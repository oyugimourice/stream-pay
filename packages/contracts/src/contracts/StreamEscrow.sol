// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// ─────────────────────────────────────────────────────────────
// StreamEscrow.sol
//
// Holds consumer USDC deposits and settles per-tick payments.
// Deployed on Arc EVM testnet.
//
// Key design decisions:
//   - Uses USDC (ERC-20) as the payment token
//   - Only the authorized payment service can call settlePayment()
//   - Consumers can deposit/withdraw at any time
//   - All settlement amounts are in USDC (6 decimal places)
// ─────────────────────────────────────────────────────────────

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

contract StreamEscrow {
    // ── State ──────────────────────────────────────────────────
    IERC20 public immutable usdc;
    address public owner;
    address public paymentService;   // Only this address can call settlePayment()
    uint256 public platformFeeBps;   // Basis points (500 = 5%)
    address public feeRecipient;

    // consumer address → USDC balance in escrow (in USDC micro-units, 6 decimals)
    mapping(address => uint256) public balances;

    // ── Events ─────────────────────────────────────────────────
    event Deposited(address indexed consumer, uint256 amount);
    event Withdrawn(address indexed consumer, uint256 amount);
    event PaymentSettled(
        address indexed consumer,
        address indexed publisher,
        uint256 amount,
        uint256 platformFee,
        bytes32 indexed feedId,
        string sessionId
    );
    event PaymentServiceUpdated(address indexed oldService, address indexed newService);

    // ── Errors ─────────────────────────────────────────────────
    error InsufficientBalance(address consumer, uint256 requested, uint256 available);
    error UnauthorizedCaller(address caller);
    error ZeroAmount();
    error TransferFailed();

    // ── Constructor ────────────────────────────────────────────
    constructor(
        address _usdc,
        address _paymentService,
        uint256 _platformFeeBps,
        address _feeRecipient
    ) {
        usdc = IERC20(_usdc);
        owner = msg.sender;
        paymentService = _paymentService;
        platformFeeBps = _platformFeeBps;
        feeRecipient = _feeRecipient;
    }

    // ── Modifiers ──────────────────────────────────────────────
    modifier onlyOwner() {
        if (msg.sender != owner) revert UnauthorizedCaller(msg.sender);
        _;
    }

    modifier onlyPaymentService() {
        if (msg.sender != paymentService) revert UnauthorizedCaller(msg.sender);
        _;
    }

    // ── Consumer actions ───────────────────────────────────────

    /// @notice Deposit USDC into escrow to fund streaming sessions
    function deposit(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        bool ok = usdc.transferFrom(msg.sender, address(this), amount);
        if (!ok) revert TransferFailed();
        balances[msg.sender] += amount;
        emit Deposited(msg.sender, amount);
    }

    /// @notice Withdraw unused USDC from escrow
    function withdraw(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        uint256 balance = balances[msg.sender];
        if (balance < amount) revert InsufficientBalance(msg.sender, amount, balance);
        balances[msg.sender] -= amount;
        bool ok = usdc.transfer(msg.sender, amount);
        if (!ok) revert TransferFailed();
        emit Withdrawn(msg.sender, amount);
    }

    // ── Payment settlement (called by Payment Service) ─────────

    /// @notice Settle a tick payment: deduct from consumer, send to publisher
    /// @dev Called by the authorized payment service after each tick batch
    function settlePayment(
        address consumer,
        address publisher,
        uint256 amount,
        bytes32 feedId,
        string calldata sessionId
    ) external onlyPaymentService {
        if (amount == 0) revert ZeroAmount();

        uint256 balance = balances[consumer];
        if (balance < amount) revert InsufficientBalance(consumer, amount, balance);

        // Calculate platform fee
        uint256 fee = (amount * platformFeeBps) / 10000;
        uint256 publisherAmount = amount - fee;

        // Deduct from consumer escrow
        balances[consumer] -= amount;

        // Transfer to publisher
        bool ok1 = usdc.transfer(publisher, publisherAmount);
        if (!ok1) revert TransferFailed();

        // Transfer platform fee
        if (fee > 0) {
            bool ok2 = usdc.transfer(feeRecipient, fee);
            if (!ok2) revert TransferFailed();
        }

        emit PaymentSettled(consumer, publisher, publisherAmount, fee, feedId, sessionId);
    }

    /// @notice Get balance for a consumer
    function getBalance(address consumer) external view returns (uint256) {
        return balances[consumer];
    }

    // ── Admin ──────────────────────────────────────────────────

    function updatePaymentService(address newService) external onlyOwner {
        emit PaymentServiceUpdated(paymentService, newService);
        paymentService = newService;
    }

    function updatePlatformFee(uint256 newFeeBps) external onlyOwner {
        require(newFeeBps <= 1000, "Fee cannot exceed 10%");
        platformFeeBps = newFeeBps;
    }
}

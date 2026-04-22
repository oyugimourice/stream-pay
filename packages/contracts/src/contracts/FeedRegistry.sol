// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// ─────────────────────────────────────────────────────────────
// FeedRegistry.sol
//
// On-chain registry of all StreamPay data feeds.
// Provides permissionless feed registration and discovery.
// ─────────────────────────────────────────────────────────────

contract FeedRegistry {
    struct Feed {
        bytes32 id;
        address publisher;
        address payoutWallet;   // Where USDC payments are sent
        uint256 pricePerTick;   // In USDC micro-units (6 decimals)
        uint256 tickIntervalMs;
        bool isActive;
        uint256 registeredAt;
    }

    // feedId → Feed
    mapping(bytes32 => Feed) public feeds;

    // publisher address → list of their feed IDs
    mapping(address => bytes32[]) public publisherFeeds;

    bytes32[] public allFeedIds;

    event FeedRegistered(bytes32 indexed feedId, address indexed publisher, uint256 pricePerTick);
    event FeedPriceUpdated(bytes32 indexed feedId, uint256 oldPrice, uint256 newPrice);
    event FeedDeactivated(bytes32 indexed feedId);

    error FeedNotFound(bytes32 feedId);
    error NotPublisher(bytes32 feedId, address caller);
    error FeedAlreadyExists(bytes32 feedId);

    /// @notice Register a new feed (permissionless)
    /// @param slug  URL-friendly identifier (used to derive feedId)
    /// @param pricePerTick  USDC micro-units per tick (e.g. 100 = $0.0001)
    /// @param tickIntervalMs  How often ticks are emitted
    /// @param payoutWallet  Where to send USDC revenue
    function registerFeed(
        string calldata slug,
        uint256 pricePerTick,
        uint256 tickIntervalMs,
        address payoutWallet
    ) external returns (bytes32 feedId) {
        feedId = keccak256(abi.encodePacked(msg.sender, slug));
        if (feeds[feedId].registeredAt != 0) revert FeedAlreadyExists(feedId);

        feeds[feedId] = Feed({
            id: feedId,
            publisher: msg.sender,
            payoutWallet: payoutWallet,
            pricePerTick: pricePerTick,
            tickIntervalMs: tickIntervalMs,
            isActive: true,
            registeredAt: block.timestamp
        });

        publisherFeeds[msg.sender].push(feedId);
        allFeedIds.push(feedId);

        emit FeedRegistered(feedId, msg.sender, pricePerTick);
    }

    /// @notice Update tick price for an existing feed
    function updatePrice(bytes32 feedId, uint256 newPrice) external {
        Feed storage feed = feeds[feedId];
        if (feed.registeredAt == 0) revert FeedNotFound(feedId);
        if (feed.publisher != msg.sender) revert NotPublisher(feedId, msg.sender);
        uint256 old = feed.pricePerTick;
        feed.pricePerTick = newPrice;
        emit FeedPriceUpdated(feedId, old, newPrice);
    }

    /// @notice Deactivate a feed
    function deactivateFeed(bytes32 feedId) external {
        Feed storage feed = feeds[feedId];
        if (feed.registeredAt == 0) revert FeedNotFound(feedId);
        if (feed.publisher != msg.sender) revert NotPublisher(feedId, msg.sender);
        feed.isActive = false;
        emit FeedDeactivated(feedId);
    }

    /// @notice Get all feed IDs (for indexing)
    function getAllFeedIds() external view returns (bytes32[] memory) {
        return allFeedIds;
    }

    /// @notice Get feeds by publisher
    function getPublisherFeeds(address publisher) external view returns (bytes32[] memory) {
        return publisherFeeds[publisher];
    }
}

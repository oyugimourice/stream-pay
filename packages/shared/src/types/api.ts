/**
 * Common API response types and interfaces
 * Used across all services for consistent API responses
 */

/**
 * Standard API response wrapper
 * @template T - The type of data being returned
 */
export interface ApiResponse<T = any> {
  /** Indicates if the request was successful */
  success: boolean
  /** The response data (only present on success) */
  data?: T
  /** Error information (only present on failure) */
  error?: ApiError
  /** Additional metadata about the response */
  meta?: ResponseMeta
}

/**
 * Standard error response structure
 */
export interface ApiError {
  /** Machine-readable error code */
  code: string
  /** Human-readable error message */
  message: string
  /** Additional error details or context */
  details?: Record<string, any>
  /** Stack trace (only in development) */
  stack?: string
}

/**
 * Pagination and metadata for list responses
 */
export interface ResponseMeta {
  /** Current page number (1-based) */
  page?: number
  /** Number of items per page */
  limit?: number
  /** Total number of items available */
  total?: number
  /** Whether there are more items available */
  hasMore?: boolean
  /** Timestamp of the response */
  timestamp?: string
}

/**
 * Paginated list response
 * @template T - The type of items in the list
 */
export interface PaginatedResponse<T> {
  items: T[]
  meta: ResponseMeta
}

/**
 * Request parameters for pagination
 */
export interface PaginationParams {
  /** Page number (1-based, default: 1) */
  page?: number
  /** Items per page (default: 20, max: 100) */
  limit?: number
  /** Sort field */
  sortBy?: string
  /** Sort order */
  sortOrder?: 'asc' | 'desc'
}

/**
 * Success response helper
 * @template T - The type of data being returned
 */
export function createSuccessResponse<T>(
  data: T,
  meta?: ResponseMeta
): ApiResponse<T> {
  return {
    success: true,
    data,
    meta
  }
}

/**
 * Error response helper
 */
export function createErrorResponse(
  code: string,
  message: string,
  details?: Record<string, any>
): ApiResponse<never> {
  return {
    success: false,
    error: {
      code,
      message,
      details
    }
  }
}

/**
 * Type guard to check if response is successful
 */
export function isSuccessResponse<T>(
  response: ApiResponse<T>
): response is ApiResponse<T> & { success: true; data: T } {
  return response.success === true && response.data !== undefined
}

/**
 * Type guard to check if response is an error
 */
export function isErrorResponse(
  response: ApiResponse<any>
): response is ApiResponse<never> & { success: false; error: ApiError } {
  return response.success === false && response.error !== undefined
}

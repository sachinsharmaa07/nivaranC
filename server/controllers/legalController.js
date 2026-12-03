import { getLegalMeta } from '../constants/legal.js'

/**
 * GET /api/legal/meta (public, no auth required)
 * Returns current policy versions, draft status, deployment mode, hosting region,
 * details sourced strictly from environment variables.
 */
export const getPublicLegalMeta = async (req, res) => {
  return res.status(200).json(getLegalMeta())
}

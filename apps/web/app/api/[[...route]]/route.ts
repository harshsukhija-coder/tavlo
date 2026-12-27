import api from '@/server/api'
export const runtime = 'nodejs'
const handle = (request: Request) => api.fetch(request)
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE }

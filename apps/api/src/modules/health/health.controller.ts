import { Controller, Get } from '@nestjs/common'

interface HealthResponse {
  status: 'ok'
  timestamp: string
}

@Controller('health')
export class HealthController {
  // Public endpoint — no auth required (used by docker healthcheck / load balancer probes)
  @Get()
  check(): HealthResponse {
    return {
      status: 'ok',
      timestamp: new Date().toISOString()
    }
  }
}

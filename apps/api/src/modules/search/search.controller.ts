import {
  Controller,
  Get,
  Query,
  UseGuards
} from '@nestjs/common'
import {
  SearchRequestSchema,
  type SearchRequest,
  type SearchResponse
} from '@meetflow/shared-types'
import { SearchService } from './search.service'
import { ZodValidationPipe } from '../auth/dto/zod-validation.pipe'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@Controller('search')
@UseGuards(JwtAuthGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  async search(
    @CurrentUser('id') ownerId: string,
    @Query(new ZodValidationPipe(SearchRequestSchema)) query: SearchRequest
  ): Promise<SearchResponse> {
    return this.searchService.search(ownerId, query)
  }
}

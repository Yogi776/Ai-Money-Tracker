import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { SearchService } from './search.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';
import { SearchFilters } from './search.repository.js';

@ApiTags('Search')
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @ApiOperation({ summary: 'Search transactions' })
  @ApiQuery({ name: 'q', required: false, description: 'Search query string' })
  @ApiQuery({ name: 'type', required: false, enum: ['expense', 'income'] })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'minAmount', required: false })
  @ApiQuery({ name: 'maxAmount', required: false })
  @ApiQuery({ name: 'merchant', required: false })
  @ApiQuery({ name: 'tags', required: false, type: String, isArray: true })
  @ApiResponse({ status: 200, description: 'Search results' })
  search(
    @CurrentUser() user: RequestUser,
    @Query('q') query?: string,
    @Query('type') type?: 'expense' | 'income',
    @Query('categoryId') categoryId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('minAmount') minAmount?: string,
    @Query('maxAmount') maxAmount?: string,
    @Query('merchant') merchant?: string,
    @Query('tags') tags?: string | string[],
  ) {
    const filters: SearchFilters = {};

    if (type) filters.type = type;
    if (categoryId) filters.categoryId = categoryId;
    if (startDate) filters.startDate = new Date(startDate);
    if (endDate) filters.endDate = new Date(endDate);
    if (minAmount) filters.minAmount = parseFloat(minAmount);
    if (maxAmount) filters.maxAmount = parseFloat(maxAmount);
    if (merchant) filters.merchant = merchant;
    if (tags) {
      filters.tags = Array.isArray(tags) ? tags : [tags];
    }

    return this.searchService.search(user.id, query || '', filters);
  }
}

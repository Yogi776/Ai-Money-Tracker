import { Injectable } from '@nestjs/common';
import { SearchRepository, SearchFilters } from './search.repository.js';

@Injectable()
export class SearchService {
  constructor(private readonly repository: SearchRepository) {}

  async search(userId: string, query: string, filters: SearchFilters = {}) {
    return this.repository.search(userId, query, filters);
  }
}

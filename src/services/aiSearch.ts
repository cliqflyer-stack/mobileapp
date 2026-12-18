import { api } from './http';
import { AiSearchResponse } from '../data/aiAssistantData';

export interface AiSearchRequest {
  query: string;
  /** City slug from the neighbourhood screen, e.g. `markham-on`. Never coordinates. */
  cityId?: string;
  /** Limit the comparison to one store. */
  merchantId?: string;
}

/** Natural-language search over the current flyers. Public: works signed out. */
export function searchShopping(request: AiSearchRequest): Promise<AiSearchResponse> {
  return api<AiSearchResponse>('/api/v1/ai/search', {
    method: 'POST',
    body: request,
    auth: false,
  });
}

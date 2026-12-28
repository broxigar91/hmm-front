import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateEconomyRequest,
  EconomicEntryDto,
  EconomicEntryFilters,
  EconomicEntryRequest,
  EconomySummaryDto,
} from '../models/hmm.models';

@Injectable({ providedIn: 'root' })
export class EconomyService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/economies`;

  listEconomies(): Observable<EconomySummaryDto[]> {
    return this.http.get<EconomySummaryDto[]>(this.baseUrl);
  }

  getEconomy(economyId: number): Observable<EconomySummaryDto> {
    return this.http.get<EconomySummaryDto>(`${this.baseUrl}/${economyId}`);
  }

  createEconomy(payload: CreateEconomyRequest): Observable<EconomySummaryDto> {
    return this.http.post<EconomySummaryDto>(this.baseUrl, payload);
  }

  listEntries(economyId: number, filters?: EconomicEntryFilters): Observable<EconomicEntryDto[]> {
    let params = new HttpParams();
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);
    if (filters?.eeType) params = params.set('eeType', filters.eeType);
    return this.http.get<EconomicEntryDto[]>(`${this.baseUrl}/${economyId}/entries`, { params });
  }

  createEntry(economyId: number, payload: EconomicEntryRequest): Observable<EconomicEntryDto> {
    return this.http.post<EconomicEntryDto>(`${this.baseUrl}/${economyId}/entries`, payload);
  }

  updateEntry(
    economyId: number,
    entryId: number,
    payload: EconomicEntryRequest,
  ): Observable<EconomicEntryDto> {
    return this.http.put<EconomicEntryDto>(
      `${this.baseUrl}/${economyId}/entries/${entryId}`,
      payload,
    );
  }

  deleteEntry(economyId: number, entryId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${economyId}/entries/${entryId}`);
  }
}

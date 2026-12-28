import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AddHomeMemberRequest,
  HomeDto,
  HomeMemberDto,
  HomeRequest,
  HomeTaskDto,
  HomeTaskFilters,
  HomeTaskRequest,
  ShopListAddRequest,
  ShopListItemDto,
  ShopListUpdateRequest,
} from '../models/hmm.models';

@Injectable({ providedIn: 'root' })
export class HomeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/homes`;

  listHomes(): Observable<HomeDto[]> {
    return this.http.get<HomeDto[]>(this.baseUrl);
  }

  getHome(homeId: number): Observable<HomeDto> {
    return this.http.get<HomeDto>(`${this.baseUrl}/${homeId}`);
  }

  createHome(payload: HomeRequest): Observable<HomeDto> {
    return this.http.post<HomeDto>(this.baseUrl, payload);
  }

  updateHome(homeId: number, payload: HomeRequest): Observable<HomeDto> {
    return this.http.put<HomeDto>(`${this.baseUrl}/${homeId}`, payload);
  }

  deleteHome(homeId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${homeId}`);
  }

  // Miembros
  listMembers(homeId: number): Observable<HomeMemberDto[]> {
    return this.http.get<HomeMemberDto[]>(`${this.baseUrl}/${homeId}/members`);
  }

  addMember(homeId: number, payload: AddHomeMemberRequest): Observable<HomeMemberDto> {
    return this.http.post<HomeMemberDto>(`${this.baseUrl}/${homeId}/members`, payload);
  }

  removeMember(homeId: number, userId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${homeId}/members/${userId}`);
  }

  // Tareas
  listTasks(homeId: number, filters?: HomeTaskFilters): Observable<HomeTaskDto[]> {
    let params = new HttpParams();
    if (filters?.isCompleted !== undefined) {
      params = params.set('isCompleted', String(filters.isCompleted));
    }
    if (filters?.assignedUserId !== undefined) {
      params = params.set('assignedUserId', String(filters.assignedUserId));
    }
    if (filters?.type) {
      params = params.set('type', filters.type);
    }
    if (filters?.priorityLevel) {
      params = params.set('priorityLevel', filters.priorityLevel);
    }
    return this.http.get<HomeTaskDto[]>(`${this.baseUrl}/${homeId}/tasks`, { params });
  }

  createTask(homeId: number, payload: HomeTaskRequest): Observable<HomeTaskDto> {
    return this.http.post<HomeTaskDto>(`${this.baseUrl}/${homeId}/tasks`, payload);
  }

  updateTask(homeId: number, taskId: number, payload: HomeTaskRequest): Observable<HomeTaskDto> {
    return this.http.put<HomeTaskDto>(`${this.baseUrl}/${homeId}/tasks/${taskId}`, payload);
  }

  setTaskCompletion(
    homeId: number,
    taskId: number,
    isCompleted: boolean,
  ): Observable<HomeTaskDto> {
    return this.http.patch<HomeTaskDto>(`${this.baseUrl}/${homeId}/tasks/${taskId}/completion`, {
      isCompleted,
    });
  }

  deleteTask(homeId: number, taskId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${homeId}/tasks/${taskId}`);
  }

  // Lista de la compra
  listShopItems(homeId: number, isPurchased?: boolean): Observable<ShopListItemDto[]> {
    let params = new HttpParams();
    if (isPurchased !== undefined) {
      params = params.set('isPurchased', String(isPurchased));
    }
    return this.http.get<ShopListItemDto[]>(`${this.baseUrl}/${homeId}/shop-list`, { params });
  }

  addShopItem(homeId: number, payload: ShopListAddRequest): Observable<ShopListItemDto> {
    return this.http.post<ShopListItemDto>(`${this.baseUrl}/${homeId}/shop-list`, payload);
  }

  updateShopItem(
    homeId: number,
    itemId: number,
    payload: ShopListUpdateRequest,
  ): Observable<ShopListItemDto> {
    return this.http.put<ShopListItemDto>(
      `${this.baseUrl}/${homeId}/shop-list/${itemId}`,
      payload,
    );
  }

  setShopItemPurchased(
    homeId: number,
    itemId: number,
    isPurchased: boolean,
  ): Observable<ShopListItemDto> {
    return this.http.patch<ShopListItemDto>(
      `${this.baseUrl}/${homeId}/shop-list/${itemId}/purchase`,
      { isPurchased },
    );
  }

  deleteShopItem(homeId: number, itemId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${homeId}/shop-list/${itemId}`);
  }
}

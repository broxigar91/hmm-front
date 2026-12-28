import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ProductDto,
  ProductRequest,
  ProductType,
  RecipeDto,
  RecipeRequest,
} from '../models/hmm.models';

@Injectable({ providedIn: 'root' })
export class KitchenService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  // Productos
  listProducts(search?: string, type?: ProductType): Observable<ProductDto[]> {
    let params = new HttpParams();
    if (search?.trim()) params = params.set('search', search.trim());
    if (type) params = params.set('type', type);
    return this.http.get<ProductDto[]>(`${this.baseUrl}/products`, { params });
  }

  createProduct(payload: ProductRequest): Observable<ProductDto> {
    return this.http.post<ProductDto>(`${this.baseUrl}/products`, payload);
  }

  updateProduct(productId: number, payload: ProductRequest): Observable<ProductDto> {
    return this.http.put<ProductDto>(`${this.baseUrl}/products/${productId}`, payload);
  }

  deleteProduct(productId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/products/${productId}`);
  }

  // Recetas
  listRecipes(search?: string): Observable<RecipeDto[]> {
    let params = new HttpParams();
    if (search?.trim()) params = params.set('search', search.trim());
    return this.http.get<RecipeDto[]>(`${this.baseUrl}/recipes`, { params });
  }

  getRecipe(recipeId: number): Observable<RecipeDto> {
    return this.http.get<RecipeDto>(`${this.baseUrl}/recipes/${recipeId}`);
  }

  createRecipe(payload: RecipeRequest): Observable<RecipeDto> {
    return this.http.post<RecipeDto>(`${this.baseUrl}/recipes`, payload);
  }

  updateRecipe(recipeId: number, payload: RecipeRequest): Observable<RecipeDto> {
    return this.http.put<RecipeDto>(`${this.baseUrl}/recipes/${recipeId}`, payload);
  }

  deleteRecipe(recipeId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/recipes/${recipeId}`);
  }
}

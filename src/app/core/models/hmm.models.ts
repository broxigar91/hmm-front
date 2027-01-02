// Enums exactos de 04-API-CONTRACT.md (serializados como strings)

export const ECONOMIC_ENTRY_TYPES = [
  'Income',
  'Food',
  'Technology',
  'Medical',
  'Tax',
  'Subscription',
  'GoingOut',
  'Fuel',
  'Mortage',
  'Insurance',
  'LightBill',
  'WaterBill',
  'InternetBill',
] as const;
export type EconomicEntryType = (typeof ECONOMIC_ENTRY_TYPES)[number];

export const EXPENSE_ENTRY_TYPES = ECONOMIC_ENTRY_TYPES.filter(
  (t): t is Exclude<EconomicEntryType, 'Income'> => t !== 'Income',
);

export const PRIORITY_LEVELS = ['VeryLow', 'Low', 'Medium', 'High', 'VeryHigh'] as const;
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];

export const PRODUCT_TYPES = ['Cleaning', 'Food', 'DailyUse'] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const TASK_TYPES = ['Cleaning', 'Laundry', 'Buy', 'Fix'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export type EconomyScope = 'Personal' | 'Home';

export const MODULE_ROLES = ['Home', 'Economy', 'Kitchen'] as const;
export type ModuleRole = (typeof MODULE_ROLES)[number];
export type AppRole = ModuleRole | 'SuperAdmin';

// RFC 7807 ProblemDetails
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  errors?: Record<string, string[]>;
}

// Auth & User
export interface UserDto {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl: string | null;
  roles: AppRole[];
  hasCompletedOnboarding: boolean;
}

export interface UserRolesResponse {
  roles: AppRole[];
  hasCompletedOnboarding: boolean;
}

export interface UpdateUserRolesRequest {
  roles: ModuleRole[];
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  user: UserDto;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface AvatarResponse {
  avatarUrl: string;
}

// Dashboard
export interface EconomySummaryDto {
  economyId: number;
  scope: EconomyScope;
  homeId: number | null;
  label: string;
  totalIncome: number;
  totalExpenses: number;
  balance: number;
}

export interface HomeTaskDto {
  id: number;
  homeId: number;
  homeName: string;
  assignedUserId: number;
  assignedUserName: string;
  createdByUserId: number;
  description: string;
  type: TaskType;
  priorityLevel: PriorityLevel;
  isCompleted: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface ShopListItemDto {
  id: number;
  homeId: number;
  homeName: string;
  productId: number;
  productName: string;
  productType: ProductType;
  productDescription?: string | null;
  quantity: number;
  isPurchased: boolean;
  createdAt: string;
}

export interface DashboardDto {
  pendingTasks: HomeTaskDto[];
  economySummaries: EconomySummaryDto[];
  pendingShopList: ShopListItemDto[];
}

// Homes & Members
export interface HomeDto {
  id: number;
  name: string;
  memberCount: number;
  economyId: number;
}

export interface HomeRequest {
  name: string;
}

export interface HomeMemberDto {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl: string | null;
}

export interface AddHomeMemberRequest {
  email: string;
}

export interface HomeTaskRequest {
  assignedUserId: number;
  description: string;
  type: TaskType;
  priorityLevel: PriorityLevel;
}

export interface HomeTaskFilters {
  isCompleted?: boolean;
  assignedUserId?: number;
  type?: TaskType;
  priorityLevel?: PriorityLevel;
}

export interface ShopListAddRequest {
  productId: number;
  quantity?: number;
}

export interface ShopListUpdateRequest {
  quantity: number;
  isPurchased: boolean;
}

// Economies & Entries
export interface CreateEconomyRequest {
  homeId: number | null;
}

export interface EconomicEntryDto {
  id: number;
  economyId: number;
  value: number;
  date: string; // YYYY-MM-DD
  eeType: EconomicEntryType;
  description: string | null;
}

export interface EconomicEntryRequest {
  value: number;
  date: string;
  eeType: EconomicEntryType;
  description?: string | null;
}

export interface EconomicEntryFilters {
  from?: string;
  to?: string;
  eeType?: EconomicEntryType;
}

// Kitchen: Products & Recipes
export interface ProductDto {
  id: number;
  name: string;
  description: string | null;
  type: ProductType;
}

export interface ProductRequest {
  name: string;
  description?: string | null;
  type: ProductType;
}

export interface RecipeIngredientDto {
  ingredientId: number;
  productName: string;
  grams: number | null;
  units: number | null;
}

export interface RecipeIngredientInput {
  ingredientId: number;
  grams: number | null;
  units: number | null;
}

export interface RecipeDto {
  id: number;
  name: string;
  elaboration: string | null;
  ingredients: RecipeIngredientDto[];
}

export interface RecipeRequest {
  name: string;
  elaboration?: string | null;
  ingredients: RecipeIngredientInput[];
}

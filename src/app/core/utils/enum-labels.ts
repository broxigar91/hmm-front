import {
  EconomicEntryType,
  PriorityLevel,
  ProductType,
  TaskType,
} from '../models/hmm.models';

export type BadgeVariant =
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'purple';

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  VeryLow: 'Muy baja',
  Low: 'Baja',
  Medium: 'Media',
  High: 'Alta',
  VeryHigh: 'Muy alta',
};

export const PRIORITY_BADGE_VARIANT: Record<PriorityLevel, BadgeVariant> = {
  VeryLow: 'neutral',
  Low: 'neutral',
  Medium: 'info',
  High: 'warning',
  VeryHigh: 'danger',
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  Cleaning: 'Limpieza',
  Laundry: 'Lavandería',
  Buy: 'Compra',
  Fix: 'Arreglo',
};

export const TASK_TYPE_BADGE_VARIANT: Record<TaskType, BadgeVariant> = {
  Cleaning: 'primary',
  Laundry: 'info',
  Buy: 'warning',
  Fix: 'purple',
};

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  Food: 'Alimentación',
  Cleaning: 'Limpieza',
  DailyUse: 'Uso diario',
};

export const PRODUCT_TYPE_BADGE_VARIANT: Record<ProductType, BadgeVariant> = {
  Food: 'success',
  Cleaning: 'info',
  DailyUse: 'neutral',
};

export const ECONOMIC_ENTRY_TYPE_LABELS: Record<EconomicEntryType, string> = {
  Income: 'Ingreso',
  Food: 'Alimentación',
  Technology: 'Tecnología',
  Medical: 'Salud',
  Tax: 'Impuestos',
  Subscription: 'Suscripciones',
  GoingOut: 'Ocio',
  Fuel: 'Combustible',
  Mortage: 'Hipoteca',
  Insurance: 'Seguros',
  LightBill: 'Luz',
  WaterBill: 'Agua',
  InternetBill: 'Internet',
};

export function isIncomeType(type: EconomicEntryType): boolean {
  return type === 'Income';
}

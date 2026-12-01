import type { Timestamp } from 'firebase/firestore';
export type Role = 'OWNER' | 'RESTAURANT_ADMIN' | 'EMPLOYEE';
export type Permission = 'manage_orders' | 'manage_products' | 'view_reports' | 'manage_branches';
export type OrderStatus = 'NEW'|'PENDING_CONFIRMATION'|'CONFIRMED'|'PREPARING'|'READY'|'OUT_FOR_DELIVERY'|'COMPLETED'|'CANCELLED';
export type SubscriptionStatus = 'PENDING'|'ACTIVE'|'EXPIRING'|'EXPIRED'|'SUSPENDED'|'CANCELLED';
export type PaymentStatus = 'PENDING'|'APPROVED'|'REJECTED';
export interface AppUser { uid: string; email: string; displayName: string; role: Role; restaurantId?: string; permissions: Permission[]; disabled: boolean; createdAt?: Timestamp; updatedAt?: Timestamp; }
export interface Restaurant { id: string; nameAr: string; nameEn: string; slug: string; status: 'active'|'suspended'; country: 'EG'|'SA'; currency: string; phone: string; whatsapp: string; address: string; descriptionAr?: string; descriptionEn?: string; logoUrl?: string; coverUrl?: string; workingHours?: string; deliveryFee: number; socials?: Record<string,string>; subscriptionStatus?: SubscriptionStatus; subscriptionEndAt?: Timestamp | null; createdAt?: Timestamp; updatedAt?: Timestamp; }
export interface Branch { id: string; name: string; address: string; phone: string; whatsapp?: string; hours?: string; mapUrl?: string; active: boolean; }
export interface Category { id: string; nameAr: string; nameEn: string; imageUrl?: string; sortOrder: number; active: boolean; }
export interface SizeOption { id: string; nameAr: string; nameEn: string; priceDelta: number; }
export interface AddonOption { id: string; nameAr: string; nameEn: string; price: number; required: boolean; min: number; max: number; }
export interface Product { id: string; categoryId: string; nameAr: string; nameEn: string; descAr?: string; descEn?: string; price: number; discountPrice?: number | null; imageUrl?: string; available: boolean; sortOrder: number; sizes: SizeOption[]; addons: AddonOption[]; }
export interface Plan { id: string; name: string; setupFee: number; monthlyFee: number; durationDays: number; maxBranches: number; maxEmployees: number; maxProducts: number; features: string[]; active: boolean; archived?: boolean; }
export interface Subscription { id: string; restaurantId: string; planId: string; status: SubscriptionStatus; startAt?: Timestamp; endAt?: Timestamp; createdAt?: Timestamp; }
export interface Payment { id: string; restaurantId: string; planId: string; amount: number; method: string; receiptUrl: string; status: PaymentStatus; rejectReason?: string; createdAt?: Timestamp; reviewedAt?: Timestamp; }
export interface CartItem { productId: string; nameAr: string; nameEn: string; unitPrice: number; sizeId?: string; sizeName?: string; addonIds: string[]; addonNames: string[]; quantity: number; notes?: string; lineTotal: number; }
export interface Order { id: string; orderNumber: string; restaurantId: string; items: CartItem[]; subtotal: number; deliveryFee: number; total: number; status: OrderStatus; customer: { name: string; phone: string; address?: string; notes?: string }; fulfillment: 'delivery'|'pickup'; paymentMethod: string; createdAt?: Timestamp; }
export interface AppNotification { id: string; title: string; body: string; audience?: string; audienceUid?: string; restaurantId?: string; readBy?: string[]; createdAt?: Timestamp; }
export interface SystemSettings { platformName: string; supportEmail?: string; supportPhone?: string; bankTransfer?: string; stcPay?: string; graceDays: number; }

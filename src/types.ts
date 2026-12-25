export type Diet = 'veg'|'jain'|'eggetarian'|'nonveg';
export interface Profile { diet:Diet; allergens:string[]; city:string; budget:number; address?:string }
export interface User { id:string; token:string; profile:Profile; email?:string; passwordHash?:string; createdAt:string }
export interface Restaurant { id:string; name:string; city:string; cuisines:string[]; rating:number; isOpen:boolean; description?:string; latitude?:number; longitude?:number; deliveryFee?:number }
export interface Dish { id:string; restaurantId:string; name:string; description?:string; cuisine?:string; diet?:string; isVeg:boolean; jainFriendly:boolean; spiceLevel:number; allergens:string[]; price:number; prepTime:number; rating:number }
export interface CartItem { dishId:string; quantity:number }
export interface Cart { userId:string; items:CartItem[]; updatedAt:string }
export type OrderStatus='PLACED'|'ACCEPTED'|'PREPARING'|'OUT_FOR_DELIVERY'|'DELIVERED'|'CANCELLED';
export interface Order { id:string; userId:string; items:Array<{dish:Dish;quantity:number}>; total:number; status:OrderStatus; createdAt:string; etaMinutes:number }
export interface Confirmation { id:string; userId:string; cartHash:string; expiresAt:number; used:boolean }
export interface DB { users:User[]; restaurants:Restaurant[]; dishes:Dish[]; carts:Cart[]; orders:Order[]; confirmations:Confirmation[] }

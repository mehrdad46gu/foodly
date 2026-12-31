import { OrderTracker } from "@/components/orders/order-tracker";

export const dynamic = "force-dynamic";

export default async function CustomerOrderPage({ params }: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return <OrderTracker orderId={orderId} />;
}

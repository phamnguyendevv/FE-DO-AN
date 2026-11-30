import { useEffect, useRef } from "react";
import { getPaymentSocket, PaymentSuccessEvent } from "@/lib/payment-socket";

interface UsePaymentSocketOptions {
  orderCode?: string;
  onPaymentSuccess?: (event: PaymentSuccessEvent) => void;
  enabled?: boolean;
}

function matchesOrderCode(eventOrderCode: string | undefined, targetOrderCode: string): boolean {
  if (!eventOrderCode || !targetOrderCode) return false;
  const normalizedEvent = eventOrderCode.trim().toUpperCase();
  const normalizedTarget = targetOrderCode.trim().toUpperCase();
  if (normalizedEvent === normalizedTarget) return true;

  const eventDigits = normalizedEvent.replace(/\D/g, "");
  const targetDigits = normalizedTarget.replace(/\D/g, "");
  if (!eventDigits || !targetDigits || eventDigits !== targetDigits) return false;

  const eventPrefix = normalizedEvent.replace(/[^A-Z]/g, "");
  const targetPrefix = normalizedTarget.replace(/[^A-Z]/g, "");
  return !eventPrefix || !targetPrefix || eventPrefix === targetPrefix;
}

export function usePaymentSocket({
  orderCode,
  onPaymentSuccess,
  enabled = true,
}: UsePaymentSocketOptions) {
  const onPaymentSuccessRef = useRef(onPaymentSuccess);
  onPaymentSuccessRef.current = onPaymentSuccess;

  useEffect(() => {
    if (!enabled || !orderCode || typeof window === "undefined") return;

    const socket = getPaymentSocket();
    if (!socket) return;

    const subscribeOrder = () => {
      socket.emit("subscribe_order", { orderCode });
    };

    const handlePaymentEvent = (event: PaymentSuccessEvent) => {
      if (matchesOrderCode(event.orderCode, orderCode)) {
        onPaymentSuccessRef.current?.(event);
      }
    };

    if (socket.connected) {
      subscribeOrder();
    }

    socket.on("connect", subscribeOrder);
    socket.on("payment_success", handlePaymentEvent);
    socket.on("sepay_payment_received", handlePaymentEvent);

    return () => {
      socket.off("connect", subscribeOrder);
      socket.emit("unsubscribe_order", { orderCode });
      socket.off("payment_success", handlePaymentEvent);
      socket.off("sepay_payment_received", handlePaymentEvent);
    };
  }, [orderCode, enabled]);
}

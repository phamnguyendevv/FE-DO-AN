import { io, Socket } from "socket.io-client";

import { getAuthToken } from "@/lib/api-client";
import { API_BASE } from "@/lib/api-config";

let socket: Socket | null = null;
let lastSocketToken = "";

export function getPaymentSocket(): Socket | null {
  if (typeof window === "undefined") return null;

  const token = getAuthToken();
  if (!socket) {
    lastSocketToken = token;
    socket = io(API_BASE, {
      transports: ["websocket", "polling"],
      autoConnect: true,
      withCredentials: true,
      auth: (cb) => cb({ token: getAuthToken() }),
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
  } else if (token !== lastSocketToken) {
    lastSocketToken = token;
    if (socket.connected) {
      socket.disconnect().connect();
    } else {
      socket.connect();
    }
  }

  return socket;
}

export interface PaymentSuccessEvent {
  orderCode: string;
  orderId?: number;
  amount: number;
  paymentStatus: string;
  transactionDate?: string;
  gateway?: string;
}

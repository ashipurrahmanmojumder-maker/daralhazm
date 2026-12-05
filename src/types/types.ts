import { Server as NetServer, Socket } from "net";
import { NextApiResponse } from "next";

export type NextApiResponseServerIo = NextApiResponse & {
  socket: Socket & {
    server: NetServer;
  };
};

export interface NotificationData {
  id: string;
  type: "order" | "message" | "alert";
  title: string;
  message: string;
  timestamp: Date;
  orderId?: string;
  userId?: string;
}

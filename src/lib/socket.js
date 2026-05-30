import { io } from "socket.io-client";

const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";

let socket;

export const getSocket = () => {
  if (!socket) {
    socket = io(SERVER_URL, {
      autoConnect:     false,
      withCredentials: true,
    });
  }
  return socket;
};
import { EventEmitter } from 'eventemitter3';

declare global {
  interface Window {
    gameEvents: EventEmitter;
  }
}

export {};


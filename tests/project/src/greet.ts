import { greeting, target } from "./words";

export function greet(): string {
  return `${greeting}, ${target}!`;
}

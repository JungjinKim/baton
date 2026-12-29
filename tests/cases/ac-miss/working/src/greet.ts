import { greeting, target } from "./words";

export function greet(name?: string): string {
  return `${greeting}, ${name || target}!`;
}

import { find_front_man } from "../vendor/neuro-san/graph.gen.mjs";
import { validate_network } from "../vendor/neuro-san/validation.gen.mjs";

export function validated(network: unknown, expected: string) {
  const issues = validate_network(network);
  if (issues.length || find_front_man(network) !== expected)
    throw Error("The network does not match its published entry point.");
}

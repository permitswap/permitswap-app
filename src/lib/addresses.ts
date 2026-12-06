import { StrKey } from "@stellar/stellar-sdk";

export function isAddress(value: string): boolean {
  const trimmed = value.trim();
  return trimmed !== "" && StrKey.isValidEd25519PublicKey(trimmed);
}

export function isContractId(value: string): boolean {
  const trimmed = value.trim();
  return trimmed !== "" && StrKey.isValidContract(trimmed);
}

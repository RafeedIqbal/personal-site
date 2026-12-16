import { FluidError } from "../design.ts";
import { fieldName } from "../taskSchema.ts";
import { owners, regions, sources, stages, type Deal } from "./data.ts";
import { ownerFor } from "./query.ts";

export function addMember(team: string[], name: string) {
  const label = name.trim().replace(/\s+/g, " ");
  if (!label || label.length > 40 || !/^[\p{L}\p{M}][\p{L}\p{M}\d .’'-]*$/u.test(label)) {
    throw new FluidError("Use a sample name up to 40 characters.");
  }
  const bare = fieldName(label);
  const reserved = [
    ...regions,
    ...sources,
    ...stages,
    "all",
    "open",
    "none",
    "me",
    "my",
    "myself",
    "unassigned",
    "team",
    "owner",
    "manager",
    "sales",
    "rep",
    "account",
  ];
  if (reserved.some((name) => fieldName(name) === bare))
    throw new FluidError("Choose a name that differs from a sales filter or role.");
  if (team.some((item) => fieldName(item) === bare))
    throw new FluidError("This person already belongs to the team.");
  return [...team, label];
}

export function removeMember(team: string[], name: string, deals: Deal[], draft?: Deal) {
  const label = ownerFor(name, team);
  if (!label || owners.includes(label))
    throw new FluidError("Choose a team member you added in this session.");
  if (draft?.owner === label || deals.some((d) => d.owner === label))
    throw new FluidError("Reassign this person’s deals and drafts first.");
  return team.filter((member) => member !== label);
}

// Unit tests for the Ask Pathway query parser. Run with `npm test` (Node 22.18 or newer, no extra packages).
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseIntent, parsePlayers, parsePositions, parseQuery, parseTeams, parseWindowDays } from "./askQuery.ts";

const PLAYERS = [
  { id: "p1", name: "Marcus Reed", firstName: "Marcus", lastName: "Reed" },
  { id: "p2", name: "Marcus Delgado", firstName: "Marcus", lastName: "Delgado" },
  { id: "p3", name: "Theo Ibarra", firstName: "Theo", lastName: "Ibarra" },
  { id: "p4", name: "Mason Brooks", firstName: "Mason", lastName: "Brooks" },
  { id: "p5", name: "Ty Hale", firstName: "Ty", lastName: "Hale" },
];

test("teams: every way of writing an age group", () => {
  assert.deepEqual(parseTeams("Which U16 players are in a growth phase?").teams, ["U16"]);
  assert.deepEqual(parseTeams("which under 16 players").teams, ["U16"]);
  assert.deepEqual(parseTeams("u-16 injuries").teams, ["U16"]);
  assert.deepEqual(parseTeams("under-16s injuries").teams, ["U16"]);
  assert.deepEqual(parseTeams("Who is injured in the U18s?").teams, ["U18"]);
  assert.deepEqual(parseTeams("the u 13 squad").teams, ["U13"]);
  for (const t of ["U13", "U14", "U15", "U16", "U18"]) assert.deepEqual(parseTeams(`any ${t.toLowerCase()} injuries`).teams, [t]);
});

test("teams: lists, ranges of wording and no team", () => {
  assert.deepEqual(parseTeams("Who's thin at left back across U16 and U18?").teams, ["U16", "U18"]);
  assert.deepEqual(parseTeams("U18, U13 and U15 plans").teams, ["U13", "U15", "U18"]);
  assert.deepEqual(parseTeams("under 15 and 16s").teams, ["U15", "U16"]);
  assert.deepEqual(parseTeams("U15/U16 notes").teams, ["U15", "U16"]);
  assert.deepEqual(parseTeams("Which players are in a growth phase right now?").teams, []);
  assert.deepEqual(parseTeams("no note in 2 weeks").teams, []);
  assert.deepEqual(parseTeams("who is under pressure").teams, []);
});

test("teams: an age group the academy does not have is reported, not dropped", () => {
  assert.deepEqual(parseTeams("Which U17 players are injured?"), { teams: [], unknownTeams: ["U17"] });
  assert.deepEqual(parseTeams("U16 and U17 injuries"), { teams: ["U16"], unknownTeams: ["U17"] });
});

test("positions: abbreviations and full names", () => {
  assert.deepEqual(parsePositions("any GK injured").positions, ["GK"]);
  assert.deepEqual(parsePositions("which goalkeepers are injured").positions, ["GK"]);
  assert.deepEqual(parsePositions("our keepers").positions, ["GK"]);
  assert.deepEqual(parsePositions("U16 CBs").positions, ["CB"]);
  assert.deepEqual(parsePositions("centre backs in a growth phase").positions, ["CB"]);
  assert.deepEqual(parsePositions("center-back depth").positions, ["CB"]);
  assert.deepEqual(parsePositions("thin at left back").positions, ["LB"]);
  assert.deepEqual(parsePositions("right backs").positions, ["RB"]);
  assert.deepEqual(parsePositions("defensive midfielders").positions, ["CDM"]);
  assert.deepEqual(parsePositions("attacking mids").positions, ["CAM"]);
  assert.deepEqual(parsePositions("central midfielders").positions, ["CM"]);
  assert.deepEqual(parsePositions("left wingers").positions, ["LW"]);
  assert.deepEqual(parsePositions("RW options").positions, ["RW"]);
  assert.deepEqual(parsePositions("U16 strikers").positions, ["ST"]);
});

test("positions: groups, labels and false friends", () => {
  assert.deepEqual(parsePositions("which defenders are injured").positions, ["CB", "LB", "RB"]);
  assert.deepEqual(parsePositions("midfielders").positions, ["CDM", "CM", "CAM"]);
  assert.deepEqual(parsePositions("wingers").positions, ["LW", "RW"]);
  assert.deepEqual(parsePositions("fullbacks").positions, ["LB", "RB"]);
  assert.deepEqual(parsePositions("left back and right back").positions, ["LB", "RB"]);
  assert.equal(parsePositions("which goalkeepers").label, "goalkeepers");
  assert.equal(parsePositions("which goalkeepers").singular, "goalkeeper");
  assert.equal(parsePositions("left back").label, "left backs");
  // "left back" must not also count as a generic defender or a winger
  assert.deepEqual(parsePositions("left back").positions, ["LB"]);
  // Units and ordinary words are not positions
  assert.deepEqual(parsePositions("who grew 2 cm this month").positions, []);
  assert.deepEqual(parsePositions("who is the 1st choice").positions, []);
  assert.deepEqual(parsePositions("which players are in a growth phase").positions, []);
});

test("players: full name, last name, first name, possessives", () => {
  assert.deepEqual(parsePlayers("What are Marcus Reed's focus areas?", PLAYERS), ["p1"]);
  assert.deepEqual(parsePlayers("marcus reed focus areas", PLAYERS), ["p1"]);
  assert.deepEqual(parsePlayers("Is Ibarra injured?", PLAYERS), ["p3"]);
  assert.deepEqual(parsePlayers("what is theo working on", PLAYERS), ["p3"]);
  assert.deepEqual(parsePlayers("Reed's plan", PLAYERS), ["p1"]);
  // A shared first name returns every match, and the answer names them
  assert.deepEqual(parsePlayers("what is marcus working on", PLAYERS), ["p1", "p2"]);
  assert.deepEqual(parsePlayers("Which U16 players are in a growth phase?", PLAYERS), []);
});

test("players: names that are also everyday words need a capital letter", () => {
  assert.deepEqual(parsePlayers("which mason jars", PLAYERS), []);
  assert.deepEqual(parsePlayers("who has hale and hearty attendance", PLAYERS), []);
  assert.deepEqual(parsePlayers("Is Mason injured?", PLAYERS), ["p4"]);
  assert.deepEqual(parsePlayers("How is Ty doing with his plan", PLAYERS), ["p5"]);
  assert.deepEqual(parsePlayers("mason brooks plan", PLAYERS), ["p4"]);
});

test("time window", () => {
  assert.equal(parseWindowDays("haven't had a note in 2 weeks"), 14);
  assert.equal(parseWindowDays("no note in two weeks"), 14);
  assert.equal(parseWindowDays("who hasn't been logged this week"), 7);
  assert.equal(parseWindowDays("not logged in 10 days"), 10);
  assert.equal(parseWindowDays("plans not updated in a month"), 30);
  assert.equal(parseWindowDays("which players are injured"), null);
});

test("intent: the six suggested questions", () => {
  const intent = (q) => parseQuery(q, PLAYERS).intent;
  assert.equal(intent("Which U15 players haven't had a note in 2 weeks?"), "notes");
  assert.equal(intent("Who's thin at left back across U16 and U18?"), "depth");
  assert.equal(intent("Which players are in a growth phase right now?"), "growth");
  assert.equal(intent("Who is missing travel consent for this weekend?"), "consent");
  assert.equal(intent("Show me every observation about defending in transition this month."), "transition");
  assert.equal(intent("Which players need academic support before the next trip?"), "academics");
});

test("intent: realistic director questions", () => {
  const intent = (q) => parseQuery(q, PLAYERS).intent;
  assert.equal(intent("Which U16 players are injured?"), "injuries");
  assert.equal(intent("Who is in rehab right now?"), "injuries");
  assert.equal(intent("Which U15 players are missing academic work?"), "academics");
  assert.equal(intent("Who is behind on homework?"), "academics");
  assert.equal(intent("Who hasn't been logged this week?"), "notes");
  assert.equal(intent("Which plans are out of date?"), "plans");
  assert.equal(intent("Whose development plan needs a review in the U14s?"), "plans");
  assert.equal(intent("What are Marcus Reed's focus areas?"), "focus");
  assert.equal(intent("what is theo working on"), "focus");
  assert.equal(intent("Which U14 players have overdue compliance items?"), "compliance");
  assert.equal(intent("Where are we thin in the U18s?"), "depth");
  assert.equal(intent("What is the weather tomorrow?"), null);
  assert.equal(intent("hi"), null);
});

test("intent: depth needs a depth word, a position alone is not enough", () => {
  assert.equal(parseIntent("goalkeepers", true), null);
  assert.equal(parseIntent("how many goalkeepers do we have", true), "depth");
});

test("parseQuery: everything together", () => {
  const q = parseQuery("Which under-16 goalkeepers are missing academic work before the trip?", PLAYERS);
  assert.equal(q.intent, "academics");
  assert.deepEqual(q.teams, ["U16"]);
  assert.deepEqual(q.positions, ["GK"]);
  assert.equal(q.missingWork, true);
  assert.equal(q.trip, true);
  assert.deepEqual(q.playerIds, []);

  const g = parseQuery("Which U16 players are in a growth phase?", PLAYERS);
  assert.deepEqual([g.intent, g.teams, g.positions, g.playerIds], ["growth", ["U16"], [], []]);
});

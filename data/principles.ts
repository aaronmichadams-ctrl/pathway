import type { Curriculum, CurriculumLevel, Principle, TeamKey } from "./types";

/** The academy game model: principles grouped by the 4 moments of the game. Sample content. */
export const SEED_PRINCIPLES: Principle[] = [
  {
    id: "p-buildup",
    moment: "inPossession",
    name: "Build-up",
    statement: "Build-up: play through the lines, not around them",
    description:
      "We build from the goalkeeper with patience and purpose. The aim is to find a player between the opponent's lines, facing forward, rather than circulating the ball around the outside of the block.",
    subPrinciples: ["Goalkeeper is the first attacker", "Center backs split and step in with the ball", "The 6 offers behind the first line of pressure"],
    coachingPoints: ["Scan before the ball arrives", "Play the pass that eliminates the most opponents", "Body shape open to the field"],
    drills: ["Rondo 5v2 with split pass gates", "Build-up 7v5 from the goalkeeper to target zones"],
  },
  {
    id: "p-halfturn",
    moment: "inPossession",
    name: "Receiving on the half turn",
    statement: "Receive on the half turn so the first touch goes forward",
    description:
      "Midfielders and forwards receive side-on, between the lines, so one touch takes them toward goal. This is the detail that turns possession into penetration.",
    subPrinciples: ["Check away, then come to the ball", "Receive on the back foot", "Know the next pass before the first touch"],
    coachingPoints: ["Shoulder check twice before receiving", "Open the hips to the forward option", "First touch away from pressure"],
    drills: ["Diamond passing with a scan call", "Color-call rondo: name the color before the first touch"],
  },
  {
    id: "p-width",
    moment: "inPossession",
    name: "Width and depth",
    statement: "Create width and depth to stretch the block",
    description:
      "We make the field big when we have the ball. Wide players hold the touchline and the 9 pins the last line, which opens the spaces inside for our midfielders.",
    subPrinciples: ["Weak-side winger stays wide", "Full back and winger on different lines", "The 9 threatens the space behind"],
    coachingPoints: ["Hold your position even when the ball is far away", "Switch when the near side is closed", "Run to create space for a teammate"],
    drills: ["Switch of play game with wide channels", "8v8 with bonus goals after a switch"],
  },
  {
    id: "p-final",
    moment: "inPossession",
    name: "Final third",
    statement: "Final third: combine and arrive in the box with numbers",
    description:
      "In the final third we look for combinations, cut-backs and runs across defenders. We want at least three players arriving in the box on every cross or cut-back.",
    subPrinciples: ["Third-man runs around the box", "Cut-back before the cross", "Near post, far post and penalty spot occupied"],
    coachingPoints: ["Play, then move beyond the ball", "Finish across the goalkeeper", "Attack the ball, do not wait for it"],
    drills: ["Cut-back and far post finishing", "Unit pattern with a striker trigger"],
  },
  {
    id: "p-counterpress",
    moment: "defTransition",
    name: "Defending in transition",
    statement: "Defending in transition: counter-press within 5 seconds",
    description:
      "The moment we lose the ball, the nearest players press it and everyone else closes the central spaces. We aim to win it back within 5 seconds or force the opponent backward.",
    subPrinciples: ["Nearest player presses the ball immediately", "Second and third players lock the nearest passes", "Wide players hold their lane instead of drifting central"],
    coachingPoints: ["React on the loss, not after the first pass", "Stay in your lane so the far side is protected", "If the press is beaten, recover goal side"],
    drills: ["4v4 plus 3 transition game with a 5 second counter-press rule", "Positional rondo: lose it, win it back inside the grid"],
  },
  {
    id: "p-restdef",
    moment: "defTransition",
    name: "Rest defense",
    statement: "Rest defense: stay compact and central behind the ball",
    description:
      "While we attack, the players behind the ball are already set up to defend. A back three plus the 6 stay connected and central so a lost ball does not become a counter.",
    subPrinciples: ["Three plus one behind the ball", "Mark the outlet striker early", "Close distances as we move up the field"],
    coachingPoints: ["Ask: if we lose it now, are we safe?", "Stay touch-tight to their 9", "Squeeze up together"],
    drills: ["Attack vs defense with a counter goal", "Back four shadow play with offside triggers"],
  },
  {
    id: "p-recover",
    moment: "defTransition",
    name: "Recovery runs",
    statement: "Recovery runs: goal side and inside first",
    description:
      "When the counter-press is beaten, every player recovers at full speed toward our goal and inside, to protect the middle before the wide areas.",
    subPrinciples: ["Sprint first, look second", "Recover inside the line of the ball", "Delay the ball carrier until help arrives"],
    coachingPoints: ["First three steps at full speed", "Get between the ball and the goal", "Communicate who takes the ball"],
    drills: ["3v2 into 5v5 recovery game", "Wave game with recovering defenders"],
  },
  {
    id: "p-press",
    moment: "outOfPossession",
    name: "High press",
    statement: "High press: go on the trigger, together",
    description:
      "We press high as a unit on clear triggers: a back pass, a poor touch, a pass to the full back. One player going alone is not a press.",
    subPrinciples: ["Front three set the trap", "Midfield jumps to the next pass", "Back line squeezes to the halfway line"],
    coachingPoints: ["Curve the run to block the pass inside", "Go when the ball travels", "Everyone moves when the first player moves"],
    drills: ["Front three press game: score by winning it in the final third", "6v4 build-out vs press with triggers"],
  },
  {
    id: "p-compact",
    moment: "outOfPossession",
    name: "Compact mid-block",
    statement: "Stay compact between the lines in the mid-block",
    description:
      "When we cannot press high we defend in a compact block, with short distances between lines, and shift together as the ball moves.",
    subPrinciples: ["No more than 12 meters between lines", "Shift as the ball travels", "Protect the center, show the ball wide"],
    coachingPoints: ["Line height follows the ball", "Stay connected to the player next to you", "Do not get pulled out by a dropping forward"],
    drills: ["Mid-block shifting 8v8 in three zones", "Shadow play: line height and squeezing up"],
  },
  {
    id: "p-1v1def",
    moment: "outOfPossession",
    name: "Defending 1v1",
    statement: "Defend 1v1: delay, show outside, win it",
    description:
      "Every player can defend one against one. We slow the attacker down, show them away from goal and win the ball when they take a heavy touch.",
    subPrinciples: ["Close quickly, arrive slowly", "Side-on body shape", "Win it on the heavy touch"],
    coachingPoints: ["Low and balanced", "Show outside in wide areas", "Stay on your feet"],
    drills: ["1v1 channel defending, show outside", "2v2 to end zones with cover"],
  },
  {
    id: "p-setdef",
    moment: "outOfPossession",
    name: "Defending set pieces",
    statement: "Defending set pieces: own your zone and your first contact",
    description:
      "Set pieces are organized by the goalkeeper. Every player knows their zone or their mark and attacks the first contact.",
    subPrinciples: ["Goalkeeper sets the wall and the marks", "Zonal players attack the ball", "Two players ready for the second ball"],
    coachingPoints: ["Be set before the kick is taken", "First contact goes high and wide", "Step out together"],
    drills: ["Set piece walk-through led by the goalkeeper", "Corner defending with second-ball transition"],
  },
  {
    id: "p-forward",
    moment: "attTransition",
    name: "First pass forward",
    statement: "Attacking transition: first pass forward after winning it",
    description:
      "When we win the ball, the first look is forward. A fast, accurate first pass beats the opponent's counter-press and starts our attack while they are open.",
    subPrinciples: ["Look forward first", "Play away from the pressure zone", "Carry forward if the pass is not on"],
    coachingPoints: ["Know your forward option before you win it", "First touch out of traffic", "Pass to the front foot of the runner"],
    drills: ["Transition game: first three passes", "Win it and break to mini goals in 8 seconds"],
  },
  {
    id: "p-runs",
    moment: "attTransition",
    name: "Runs beyond the ball",
    statement: "Support the break with runs beyond the ball",
    description:
      "A counter needs runners. When we break, at least two players sprint beyond the ball to stretch the recovering defenders.",
    subPrinciples: ["Wide runner and central runner", "Run across the defender's line", "Time the run on the carrier's open body"],
    coachingPoints: ["Sprint to get ahead of the ball", "Bend the run to stay onside", "Give the carrier two options"],
    drills: ["3v2 break to goal", "Timing runs in behind with a striker trigger"],
  },
  {
    id: "p-secure",
    moment: "attTransition",
    name: "Secure possession",
    statement: "Secure possession when the counter is not on",
    description:
      "Not every regain is a counter-attack. If the forward option is closed, we secure the ball, open up and start our build-up.",
    subPrinciples: ["Recognize when the break is closed", "Play out of the pressure zone to the far side", "Get back into our attacking shape"],
    coachingPoints: ["Decide in the first two seconds", "A safe pass backward is a good pass", "Make the field big again"],
    drills: ["Regain and decide game: break or keep", "Positional play 6v6 plus 3 after a regain"],
  },
];

const I: CurriculumLevel = "Introduce";
const D: CurriculumLevel = "Develop";
const M: CurriculumLevel = "Master";
const ORDER: TeamKey[] = ["U13", "U14", "U15", "U16", "U18"];

const GRID: Record<string, (CurriculumLevel | null)[]> = {
  "p-buildup": [I, D, D, M, M],
  "p-halfturn": [I, I, D, D, M],
  "p-width": [I, D, D, M, M],
  "p-final": [I, I, D, D, M],
  "p-counterpress": [I, I, D, D, M],
  "p-restdef": [null, I, I, D, M],
  "p-recover": [I, D, D, M, M],
  "p-press": [null, I, D, D, M],
  "p-compact": [null, null, I, D, M],
  "p-1v1def": [D, D, M, M, M],
  "p-setdef": [null, I, I, D, M],
  "p-forward": [I, D, D, M, M],
  "p-runs": [I, I, D, D, M],
  "p-secure": [null, null, I, D, D],
};

export function seedCurriculum(): Curriculum {
  const out: Curriculum = {};
  for (const [id, levels] of Object.entries(GRID)) {
    out[id] = {};
    levels.forEach((lvl, i) => {
      if (lvl) out[id][ORDER[i]] = lvl;
    });
  }
  return out;
}

const RULES: [RegExp, string][] = [
  [/defensive transition|defending in transition|counter-press|when we lose|lose it|loses it/i, "p-counterpress"],
  [/half turn/i, "p-halfturn"],
  [/secure possession|counter is not on/i, "p-secure"],
  [/first pass forward|started the attack|start the attack/i, "p-forward"],
  [/runs in behind|run in behind/i, "p-runs"],
  [/recovery run|recover goal side/i, "p-recover"],
  [/1v1 defend|defending body shape/i, "p-1v1def"],
  [/rest defense|covering the weak side/i, "p-restdef"],
  [/recovery run|recover goal side/i, "p-recover"],
  [/\bpress\b|pressing|pressed/i, "p-press"],
  [/line height|mid-block|squeez/i, "p-compact"],
  [/1v1 defend|defending body shape/i, "p-1v1def"],
  [/set piece|the wall/i, "p-setdef"],
  [/runs in behind|run in behind/i, "p-runs"],
  [/first pass forward|started the attack|start the attack/i, "p-forward"],
  [/final third|finishing|cut-back/i, "p-final"],
  [/weak side|holding width|switch of play/i, "p-width"],
  [/through the first line|between the lines|played forward|playing out|build-up|distribution|scann/i, "p-buildup"],
];

/** Best-effort link from free text (a note, a focus area title) to a principle. */
export function principleFor(text: string): string | undefined {
  for (const [re, id] of RULES) if (re.test(text)) return id;
  return undefined;
}

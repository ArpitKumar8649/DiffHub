import { threeWayMerge } from "../algorithms/myers";

// Test 1: Clean merge — A and B change different lines
const base1 = ["line1", "line2", "line3", "line4"];
const branchA1 = ["line1", "CHANGED BY A", "line3", "line4"];
const branchB1 = ["line1", "line2", "line3", "CHANGED BY B"];
const result1 = threeWayMerge(base1, branchA1, branchB1);
console.assert(result1.status === "clean", "Test 1: should be clean");
console.assert(result1.lines[1] === "CHANGED BY A", "Test 1: A change preserved");
console.assert(result1.lines[3] === "CHANGED BY B", "Test 1: B change preserved");
console.log("Test 1 passed: clean merge ✓");

// Test 2: Conflict — both branches change the same line differently
const base2 = ["line1", "shared line", "line3"];
const branchA2 = ["line1", "A version", "line3"];
const branchB2 = ["line1", "B version", "line3"];
const result2 = threeWayMerge(base2, branchA2, branchB2);
console.assert(result2.status === "conflict", "Test 2: should be conflict");
console.assert(result2.conflicts.length === 1, "Test 2: one conflict");
console.assert(result2.conflicts[0].oursLines[0] === "A version", "Test 2: ours correct");
console.assert(result2.conflicts[0].theirsLines[0] === "B version", "Test 2: theirs correct");
console.log("Test 2 passed: conflict detected ✓");

// Test 3: Same change on both branches — should be clean (not a conflict)
const base3 = ["line1", "old line", "line3"];
const branchA3 = ["line1", "new line", "line3"];
const branchB3 = ["line1", "new line", "line3"];
const result3 = threeWayMerge(base3, branchA3, branchB3);
console.assert(result3.status === "clean", "Test 3: identical changes = clean");
console.log("Test 3 passed: identical changes are clean ✓");

// Test 4: One branch unchanged — take the other branch's changes
const base4 = ["line1", "line2", "line3"];
const branchA4 = ["line1", "line2", "line3"]; // unchanged
const branchB4 = ["line1", "modified", "line3"];
const result4 = threeWayMerge(base4, branchA4, branchB4);
console.assert(result4.status === "clean", "Test 4: unchanged + changed = clean");
console.assert(result4.lines[1] === "modified", "Test 4: B change applied");
console.log("Test 4 passed: one branch unchanged ✓");

console.log("\nAll merge algorithm tests passed ✓");

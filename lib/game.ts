export const QUEST_SIZES: Record<number, number[]> = {
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5],
};

export function getQuestSize(playerCount: number, questNumber: number) {
  if (playerCount < 5 || playerCount > 10) return 0;
  if (questNumber < 1 || questNumber > 5) return 0;
  return QUEST_SIZES[playerCount][questNumber - 1];
}

export function requiresTwoFails(playerCount: number, questNumber: number) {
  return playerCount >= 7 && questNumber === 4;
}

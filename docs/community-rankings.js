const boardCache = new Map();
const cacheMilliseconds = 5 * 60_000;
const maxPlayers = 100;

export function summarizeCommunities(communities, boards, skillId) {
  const names = new Map(communities.map(community => [community.id, community]));
  const homes = new Map(), rows = [], seen = new Set();
  for (const board of boards) {
    if (seen.has(board.communityId) || !names.has(board.communityId) || board.skillId !== skillId) throw Error("Community rankings returned an unreadable response.");
    seen.add(board.communityId);
    const players = board.ranking.filter(player => player.rank <= maxPlayers);
    const totalLevel = players.reduce((sum, player) => sum + player.level, 0);
    if (players.length) rows.push({...names.get(board.communityId), totalLevel, players:players.length,
      averageLevel:totalLevel / players.length, atLimit:players.length >= maxPlayers});
    else if(names.get(board.communityId).displayWhenUnranked)rows.push({...names.get(board.communityId),totalLevel:null,players:null,averageLevel:null,rank:null,atLimit:false});
    for (const player of players) {
      if (!homes.has(player.id)) homes.set(player.id, []);
      homes.get(player.id).push(board.communityId);
    }
  }
  rows.sort((a,b) => Number(!a.players)-Number(!b.players) || b.averageLevel - a.averageLevel || a.name.localeCompare(b.name));
  let previousAverage, rank;
  rows.forEach((row,index) => {if(!row.players)return;if (row.averageLevel !== previousAverage) rank = index + 1; row.rank = rank; previousAverage = row.averageLevel;});
  return {skillId, rows, homes, complete:boards.length === communities.length,
    checkedAt:boards.length ? Math.min(...boards.map(board => board.checkedAt)) : null};
}

// Read the official per-community lists with four requests at a time. Reuse each
// successful list for five minutes across page/skill navigation in this visit.
// No character profiles, signed-in connection, or persistent player data needed.
export async function collectCommunityBoards({communities, skillId, readBoard, signal, onProgress = () => {}, now = Date.now, force = false}) {
  const boards = [], failed = [];
  let next = 0;
  async function worker() {
    while (next < communities.length) {
      signal?.throwIfAborted();
      const community = communities[next++], key = skillId + ":" + community.id;
      try {
        let snapshot = boardCache.get(key);
        if (force || !snapshot || now() - snapshot.cachedAt >= cacheMilliseconds) {
          const board = await readBoard(community.id, skillId, signal);
          if (board.communityId !== community.id || board.skillId !== skillId || !Number.isFinite(board.checkedAt) || !Array.isArray(board.ranking)) throw Error("Invalid community rankings.");
          signal?.throwIfAborted();
          snapshot = {board, cachedAt:now()}; boardCache.set(key,snapshot);
          if(boardCache.size>260)boardCache.delete(boardCache.keys().next().value);
        }
        boards.push(snapshot.board);
      } catch (error) {
        if (signal?.aborted) throw error;
        failed.push(community.id);
      }
      onProgress({completed:boards.length + failed.length, total:communities.length});
    }
  }
  await Promise.all(Array.from({length:Math.min(4, communities.length)}, worker));
  signal?.throwIfAborted();
  return {...summarizeCommunities(communities, boards, skillId), failed, total:communities.length, completed:boards.length};
}

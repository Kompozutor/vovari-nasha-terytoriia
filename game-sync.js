(() => {
  const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_PUBLISHABLE_KEY
  );

  const roomCode = "VOVARI-LOVE-2025";
  const board = document.getElementById("memory-board");

  if (!board) return;

  let updating = false;

  async function saveGame() {
    if (updating) return;

    const gameState = {
      cards: memoryCards,
      opened: memoryOpened,
      matched: memoryMatched,
      turn: memoryTurn,
      scores: memoryScores
    };

    const { error } = await client
      .from("memory_game_rooms")
      .upsert({
        room_code: roomCode,
        game_state: gameState,
        updated_at: new Date().toISOString()
      }, { onConflict: "room_code" });

    if (error) {
      document.getElementById("game-message").textContent =
        "Помилка синхронізації: " + error.message;
    }
  }

  async function loadGame() {
    const { data, error } = await client
      .from("memory_game_rooms")
      .select("game_state")
      .eq("room_code", roomCode)
      .maybeSingle();

    if (error || !data) return;

    updating = true;

    const state = data.game_state;

    memoryCards = state.cards || memoryCards;
    memoryOpened = state.opened || [];
    memoryMatched = state.matched || [];
    memoryTurn = state.turn || "Вов";
    memoryScores = state.scores || {"Вов":0,"Арі":0};

    drawMemoryGame();
    updating = false;
  }

  const originalFlip = window.flipMemoryCard;

  window.flipMemoryCard = async function(index) {
    originalFlip(index);
    await saveGame();
  };

  client
    .channel("vovari-memory-room")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "memory_game_rooms",
        filter: "room_code=eq." + roomCode
      },
      loadGame
    )
    .subscribe();

  loadGame();
})();

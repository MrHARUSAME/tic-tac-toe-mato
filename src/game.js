/**
 * src/game.js — чистая игровая логика игры «Крестики-нолики против скрипта».
 *
 * Модуль не читает и не меняет DOM, состояние партии не хранит: доской владеет
 * src/main.js. Единственное состояние вне аргументов — Math.random() в randomMark
 * и при выборе равноценных ходов.
 *
 * Публичный интерфейс (символы, которые объявляет и экспортирует этот файл):
 *   createBoard()                -> Array<string|null>  9 ячеек, все null
 *   randomMark()                 -> 'X' | 'O'           случайный знак игрока («орёл»/«решка»)
 *   checkWinner(board)           -> { winner: 'X'|'O'|null, line: number[]|null, draw: boolean }
 *   isBoardFull(board)           -> boolean             доска заполнена (признак ничьей без победителя)
 *   findBestMove(board, aiMark)  -> number              лучший ход ИИ, индекс 0..8 (минимакс); -1 если ходов нет
 *
 * Кто вызывает: index.html подключает src/main.js как <script type="module">,
 * src/main.js импортирует отсюда все пять функций и связывает их с кликами по
 * клеткам; при загрузке страницы main.js один раз вызывает randomMark() — так
 * знак человека меняется как при броске монеты. Напрямую game.js DOM не трогает.
 *
 * Проверяемый прогон логики без браузера (печатает доски, раздачу знака и ходы
 * компьютера):
 *   node src/game.js --selftest
 */

const BOARD_SIZE = 9;

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6]
];

function assertBoard(board, where) {
  if (!Array.isArray(board) || board.length !== BOARD_SIZE) {
    throw new TypeError(where + ': board должен быть массивом из 9 ячеек');
  }
}

function assertMark(mark, where) {
  if (mark !== 'X' && mark !== 'O') {
    throw new TypeError(where + ': знак должен быть "X" или "O"');
  }
}

function oppositeMark(mark) {
  return mark === 'X' ? 'O' : 'X';
}

/** Создать пустую доску: 9 ячеек, все null. */
export function createBoard() {
  return new Array(BOARD_SIZE).fill(null);
}

/** Случайный знак для человека: 'X' или 'O' с вероятностью ~50/50. */
export function randomMark() {
  return Math.random() < 0.5 ? 'X' : 'O';
}

/**
 * Проверить доску: победитель, выигрышная линия, ничья.
 * @param {Array<string|null>} board
 * @returns {{ winner: ('X'|'O'|null), line: (number[]|null), draw: boolean }}
 */
export function checkWinner(board) {
  assertBoard(board, 'checkWinner');

  for (let i = 0; i < LINES.length; i++) {
    const first = LINES[i][0];
    const second = LINES[i][1];
    const third = LINES[i][2];
    const value = board[first];
    if ((value === 'X' || value === 'O') && value === board[second] && value === board[third]) {
      return { winner: value, line: [first, second, third], draw: false };
    }
  }

  const boardIsFull = isBoardFull(board);
  return { winner: null, line: null, draw: boardIsFull };
}

/** Заполнена ли доска полностью (все 9 ячеек заняты). */
export function isBoardFull(board) {
  assertBoard(board, 'isBoardFull');
  for (let i = 0; i < BOARD_SIZE; i++) {
    const cell = board[i];
    if (cell !== 'X' && cell !== 'O') return false;
  }
  return true;
}

/**
 * Лучший ход компьютера минимаксом: забирает свой ход-победу, блокирует ход-победу
 * противника, иначе играет оптимально (против идеальной игры — ничья).
 * @param {Array<string|null>} board
 * @param {'X'|'O'} aiMark знак компьютера
 * @returns {number} индекс 0..8 или -1, если свободных клеток нет
 */
export function findBestMove(board, aiMark) {
  assertBoard(board, 'findBestMove');
  assertMark(aiMark, 'findBestMove');

  const humanMark = oppositeMark(aiMark);
  const empty = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (board[i] === null) empty.push(i);
  }
  if (empty.length === 0) return -1;

  const work = board.slice();
  let bestScore = -Infinity;
  let bestMoves = [];

  for (let i = 0; i < empty.length; i++) {
    const index = empty[i];
    work[index] = aiMark;
    const score = minimax(work, humanMark, aiMark, humanMark, 1, -Infinity, Infinity);
    work[index] = null;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [index];
    } else if (score === bestScore) {
      bestMoves.push(index);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function minimax(board, currentMark, aiMark, humanMark, depth, alpha, beta) {
  const result = checkWinner(board);
  if (result.winner === aiMark) return 10 - depth;
  if (result.winner === humanMark) return depth - 10;
  if (result.draw) return 0;

  if (currentMark === aiMark) {
    let best = -Infinity;
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (board[i] !== null) continue;
      board[i] = currentMark;
      const score = minimax(board, humanMark, aiMark, humanMark, depth + 1, alpha, beta);
      board[i] = null;
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (board[i] !== null) continue;
    board[i] = currentMark;
    const score = minimax(board, aiMark, aiMark, humanMark, depth + 1, alpha, beta);
    board[i] = null;
    if (score < best) best = score;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

/* ------------------------------------------------------------------------ */
/* Самопроверка (только запуск: node src/game.js --selftest)                */
/* ------------------------------------------------------------------------ */

function renderBoard(board) {
  const cells = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    cells.push(board[i] === null ? String(i) : board[i]);
  }
  return [
    ' ' + cells[0] + ' | ' + cells[1] + ' | ' + cells[2],
    '---+---+---',
    ' ' + cells[3] + ' | ' + cells[4] + ' | ' + cells[5],
    '---+---+---',
    ' ' + cells[6] + ' | ' + cells[7] + ' | ' + cells[8]
  ].join('\n');
}

function firstEmptyCell(board) {
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (board[i] === null) return i;
  }
  return -1;
}

/**
 * Имитация обработчика клика человека из src/main.js: клик по клетке ставит
 * выбранный знак, если клетка свободна. Возвращает true, если знак поставлен.
 */
function placeHumanMark(board, humanMark, index) {
  if (typeof index !== 'number' || index < 0 || index >= BOARD_SIZE) return false;
  if (board[index] !== null) return false;
  if (humanMark !== 'X' && humanMark !== 'O') return false;
  board[index] = humanMark;
  return true;
}

function selfTest() {
  const failures = [];
  const check = (ok, message) => {
    console.log((ok ? '  [ok]   ' : '  [FAIL] ') + message);
    if (!ok) failures.push(message);
  };

  console.log('src/game.js --selftest');
  console.log('объявленные символы: createBoard, randomMark, checkWinner, isBoardFull, findBestMove');
  check(typeof createBoard === 'function', 'createBoard объявлена');
  check(typeof randomMark === 'function', 'randomMark объявлена');
  check(typeof checkWinner === 'function', 'checkWinner объявлена');
  check(typeof isBoardFull === 'function', 'isBoardFull объявлена');
  check(typeof findBestMove === 'function', 'findBestMove объявлена');

  console.log('\n1) createBoard / isBoardFull');
  const empty = createBoard();
  console.log(renderBoard(empty));
  check(empty.length === 9 && empty.every((cell) => cell === null), 'createBoard даёт 9 ячеек null');
  check(isBoardFull(empty) === false, 'пустая доска не заполнена');
  const filled = ['O', 'X', 'O', 'X', 'O', 'X', 'X', 'O', 'X'];
  check(isBoardFull(filled) === true, 'заполненная доска: isBoardFull = true');
  check(isBoardFull(['X', 'X', 'X', 'O', 'O', null, null, null, null]) === false, 'доска с пустой клеткой не заполнена');

  console.log('\n2) checkWinner: все 8 выигрышных линий');
  for (let i = 0; i < LINES.length; i++) {
    const line = LINES[i];
    const board = createBoard();
    board[line[0]] = 'X';
    board[line[1]] = 'X';
    board[line[2]] = 'X';
    const result = checkWinner(board);
    const sameLine = result.line && result.line.join(',') === line.join(',');
    check(result.winner === 'X' && sameLine, 'линия ' + line.join(',') + ' -> X победил, line=' + result.line);
  }
  const vertical = createBoard();
  vertical[0] = 'O';
  vertical[3] = 'O';
  vertical[6] = 'O';
  check(checkWinner(vertical).winner === 'O', 'линия 0,3,6 -> O победил');
  const drawBoard = ['O', 'X', 'O', 'X', 'O', 'X', 'X', 'O', 'X'];
  const drawResult = checkWinner(drawBoard);
  check(drawResult.winner === null && drawResult.draw === true, 'полная доска без линии -> winner=null, draw=true');
  const partial = ['X', null, 'X', null, 'O', null, null, null, null];
  check(checkWinner(partial).winner === null && checkWinner(partial).draw === false, 'незаполненная доска без линии -> winner=null, draw=false');

  console.log('\n3) randomMark: знак человека выпадает случайно (аналог орёл/решка)');
  const tossTotal = 4000;
  let xCount = 0;
  let oCount = 0;
  const firstTosses = [];
  for (let i = 0; i < 20; i++) firstTosses.push(randomMark());
  for (let i = 0; i < tossTotal; i++) {
    const mark = randomMark();
    if (mark === 'X') xCount++;
    else if (mark === 'O') oCount++;
  }
  console.log('  первые 20 раздач: ' + firstTosses.join(' '));
  console.log('  всего раздач: ' + tossTotal + ', X = ' + xCount + ', O = ' + oCount);
  check(firstTosses.every((mark) => mark === 'X' || mark === 'O'), 'randomMark возвращает только "X" или "O"');
  check(xCount > 0 && oCount > 0, 'за многократный запуск партии выдаются и X, и O');
  check(xCount > tossTotal * 0.4 && xCount < tossTotal * 0.6, 'доля X в пределах 40..60%');
  check(oCount > tossTotal * 0.4 && oCount < tossTotal * 0.6, 'доля O в пределах 40..60%');

  console.log('\n4) findBestMove: компьютер забирает свой выигрышный ход');
  const winBoard = ['X', 'X', null, 'O', 'O', null, null, null, null];
  console.log(renderBoard(winBoard));
  const winMove = findBestMove(winBoard, 'X');
  console.log('  ход компьютера (X): клетка ' + winMove);
  winBoard[winMove] = 'X';
  console.log(renderBoard(winBoard));
  check(winMove === 2, 'компьютер ставит X в свободную клетку 2 своей линии');
  check(checkWinner(winBoard).winner === 'X', 'после этого хода X победил по линии 0,1,2');

  console.log('\n5) findBestMove: компьютер блокирует выигрышный ход человека');
  const blockBoard = ['O', 'O', null, 'X', null, null, null, null, null];
  console.log(renderBoard(blockBoard));
  const blockMove = findBestMove(blockBoard, 'X');
  console.log('  ход компьютера (X): клетка ' + blockMove);
  blockBoard[blockMove] = 'X';
  console.log(renderBoard(blockBoard));
  check(blockMove === 2, 'угроза O из 0,1 заблокирована клеткой 2');
  check(checkWinner(blockBoard).winner === null, 'после блока немедленной победы человека нет');

  console.log('\n6) клик человека ставит его знак, компьютер отвечает противоположным (3 «перезагрузки» страницы)');
  const clickScript = [0, 4, 2, 6, 8, 1, 3, 5, 7];
  for (let round = 0; round < 3; round++) {
    const humanMark = randomMark();
    const aiMark = oppositeMark(humanMark);
    console.log('  перезагрузка ' + (round + 1) + ': знак человека ' + humanMark + ', знак компьютера ' + aiMark);
    const board = createBoard();
    let turn = humanMark;
    let clickPointer = 0;
    let humanPlaced = 0;
    let aiPlaced = 0;
    let guard = 0;
    while (guard++ < 40) {
      const state = checkWinner(board);
      if (state.winner || state.draw) break;
      if (turn === humanMark) {
        let wanted = clickPointer < clickScript.length ? clickScript[clickPointer++] : firstEmptyCell(board);
        if (wanted >= 0 && board[wanted] !== null) {
          wanted = firstEmptyCell(board);
          console.log('  клетка уже занята — клик человека перенесён на первую свободную');
        }
        const placed = placeHumanMark(board, humanMark, wanted);
        check(placed, 'клик человека поставил ' + humanMark + ' в клетку ' + wanted);
        if (placed) humanPlaced++;
        console.log('  человек (' + humanMark + ') -> клетка ' + wanted);
      } else {
        const move = findBestMove(board, aiMark);
        if (move < 0) break;
        board[move] = aiMark;
        aiPlaced++;
        console.log('  компьютер (' + aiMark + ', минимакс) -> клетка ' + move);
      }
      console.log(renderBoard(board));
      turn = oppositeMark(turn);
    }
    const state = checkWinner(board);
    const text = state.winner
      ? state.winner + ' победил (линия ' + state.line.join(',') + ')'
      : state.draw
        ? 'ничья'
        : 'партия не завершена';
    console.log('  итог партии: ' + text);
    check(humanPlaced > 0, 'человек сделал ходов: ' + humanPlaced);
    check(aiPlaced > 0, 'компьютер сделал ходов: ' + aiPlaced);
    check(state.winner !== null || state.draw, 'партия доведена до итога');
    check(state.winner === null || state.line.length === 3, 'итог содержит выигрышную линию из 3 клеток');
    let marksCorrect = true;
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (board[i] !== null && board[i] !== humanMark && board[i] !== aiMark) marksCorrect = false;
    }
    check(marksCorrect, 'на доске только два знака: ' + humanMark + ' (человек) и ' + aiMark + ' (компьютер)');
  }

  console.log('\n7) оптимальная игра против оптимальной игры = ничья');
  for (let round = 0; round < 2; round++) {
    const first = round === 0 ? 'X' : 'O';
    const second = oppositeMark(first);
    const board = createBoard();
    let mover = first;
    let steps = 0;
    while (steps++ < 9) {
      const state = checkWinner(board);
      if (state.winner || state.draw) break;
      const move = findBestMove(board, mover);
      if (move < 0) break;
      board[move] = mover;
      mover = oppositeMark(mover);
    }
    const state = checkWinner(board);
    console.log('  первый ходил ' + first + ': ' + (state.winner ? state.winner + ' победил' : 'ничья'));
    check(state.draw === true, 'минимакс против минимакса — ничья');
    check(second === oppositeMark(first), 'второй знак противоположен первому');
  }

  console.log('\n8) 200 партий: человек играет случайные легальные ходы, компьютер — минимакс');
  let aiWins = 0;
  let humanWins = 0;
  let drawCount = 0;
  const games = 200;
  for (let g = 0; g < games; g++) {
    const humanMark = randomMark();
    const aiMark = oppositeMark(humanMark);
    const board = createBoard();
    let turn = Math.random() < 0.5 ? 'X' : 'O';
    let steps = 0;
    while (steps++ < 9) {
      const state = checkWinner(board);
      if (state.winner || state.draw) break;
      let move;
      if (turn === aiMark) {
        move = findBestMove(board, aiMark);
      } else {
        const free = [];
        for (let i = 0; i < BOARD_SIZE; i++) {
          if (board[i] === null) free.push(i);
        }
        move = free[Math.floor(Math.random() * free.length)];
      }
      if (move < 0) break;
      board[move] = turn;
      turn = oppositeMark(turn);
    }
    const state = checkWinner(board);
    if (state.winner === aiMark) aiWins++;
    else if (state.winner === humanMark) humanWins++;
    else drawCount++;
  }
  console.log('  партий: ' + games + ', побед компьютера: ' + aiWins + ', побед человека: ' + humanWins + ', ничьих: ' + drawCount);
  check(humanWins === 0, 'комплексный прогон: компьютер не проиграл ни одной партии');
  check(aiWins + drawCount === games, 'все партии имеют итог');

  console.log('\nИтог самопроверки: ' + (failures.length === 0 ? 'все проверки пройдены' : failures.length + ' провалено'));
  if (failures.length > 0) {
    for (let i = 0; i < failures.length; i++) console.log('  - ' + failures[i]);
  }
  process.exitCode = failures.length === 0 ? 0 : 1;
}

if (typeof process !== 'undefined' && process.argv && process.argv.indexOf('--selftest') !== -1) {
  selfTest();
}
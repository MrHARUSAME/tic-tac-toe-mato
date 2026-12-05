/**
 * src/main.js — точка входа игры «Крестики-нолики против скрипта».
 *
 * Назначение: связывает DOM index.html (#game-board, #status-text, #player-mark,
 * #new-game-button) с чистой логикой из src/game.js. При каждой загрузке страницы
 * знак человека раздаётся случайно — randomMark() возвращает 'X' или 'O' примерно
 * 50/50 (аналог «орёл»/«решка»). Скрипт всегда играет оставшийся знак и каждый ход
 * считает минимаксом (findBestMove): забирает свою линию-победу, блокирует линию
 * человека, иначе держит ничью.
 *
 * Публичные символы, которые объявляет и отдаёт этот файл:
 *   startNewGame()                 -> void   новая партия: пустое поле + новый случайный знак
 *   renderBoard()                  -> void   перерисовка 9 клеток, знака игрока и статуса
 *   handleCellClick(index: number) -> void   ход человека по клетке 0..8 + мгновенный ответ скрипта
 *
 * Кто вызывает: index.html подключает файл как <script type="module"> в конце body;
 * src/main.js один раз находит узлы, строит 9 клеток с классом cell, вешает обработчик
 * клика на каждую клетку и на #new-game-button, затем вызывает createBoard, randomMark,
 * checkWinner, isBoardFull, findBestMove из src/game.js.
 *
 * Поведенческий прогон вне браузера (DOM-стаб + настоящая логика src/game.js):
 *   node src/main.js
 * печатает раздачи знака, доски до/после ходов и итоги проверок; в браузере
 * (typeof document !== 'undefined') прогон не запускается.
 */

import {
  createBoard,
  randomMark,
  checkWinner,
  isBoardFull,
  findBestMove
} from './game.js';

const CELL_COUNT = 9;
const HAS_DOCUMENT = typeof document !== 'undefined' && document !== null;

const dom = {
  board: null,
  status: null,
  playerMark: null,
  newGameButton: null
};

let board = createBoard();
let playerMark = 'X';
let aiMark = 'O';
let gameActive = true;
let currentResult = null;
let cells = [];

function oppositeMark(mark) {
  return mark === 'X' ? 'O' : 'X';
}

function markName(mark) {
  return mark === 'X' ? 'X (крестики, «орёл»)' : 'O (нолики, «решка»)';
}

function setStatus(text) {
  if (dom.status) {
    dom.status.textContent = text;
  }
}

function resolveDom() {
  if (!HAS_DOCUMENT) {
    return false;
  }
  dom.board = document.getElementById('game-board');
  dom.status = document.getElementById('status-text');
  dom.playerMark = document.getElementById('player-mark');
  dom.newGameButton = document.getElementById('new-game-button');
  return Boolean(dom.board);
}

function createCell(index) {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  cell.setAttribute('role', 'gridcell');
  cell.dataset.index = String(index);
  cell.addEventListener('click', function onCellClick() {
    handleCellClick(index);
  });
  return cell;
}

function ensureCells() {
  if (!dom.board) {
    return cells;
  }
  if (cells.length === CELL_COUNT && dom.board.childElementCount === CELL_COUNT) {
    return cells;
  }
  dom.board.textContent = '';
  cells = [];
  for (let index = 0; index < CELL_COUNT; index += 1) {
    const cell = createCell(index);
    cells.push(cell);
    dom.board.appendChild(cell);
  }
  return cells;
}

function renderBoard() {
  if (dom.playerMark) {
    dom.playerMark.textContent = playerMark;
  }

  if (!dom.board) {
    return;
  }

  const target = ensureCells();
  const winLine = currentResult && currentResult.line ? currentResult.line : null;

  for (let index = 0; index < CELL_COUNT; index += 1) {
    const cell = target[index];
    const value = board[index];
    const isWinning = Boolean(winLine && winLine.indexOf(index) !== -1);

    cell.textContent = value === null ? '' : value;
    cell.classList.toggle('is-filled', value !== null);
    cell.classList.toggle('is-player', value !== null && value === playerMark);
    cell.classList.toggle('is-script', value !== null && value === aiMark);
    cell.classList.toggle('winning-cell', isWinning);
    cell.disabled = !(gameActive && value === null);
    cell.setAttribute(
      'aria-label',
      value === null
        ? 'Клетка ' + (index + 1) + ', пуста'
        : 'Клетка ' + (index + 1) + ', знак ' + value
    );
  }
}

function finishGame(result) {
  gameActive = false;
  currentResult = result;

  if (result.winner === playerMark) {
    setStatus('Победа! Ваша линия из знаков ' + playerMark + ' собрана. Нажмите «Новая игра».');
  } else if (result.winner === aiMark) {
    setStatus('Скрипт победил: линия знаком ' + aiMark + '. Нажмите «Новая игра».');
  } else {
    setStatus('Ничья: поле заполнено, линии нет. Нажмите «Новая игра».');
  }

  renderBoard();
}

function playAiMove() {
  if (!gameActive) {
    return;
  }

  const index = findBestMove(board, aiMark);
  const isValid = typeof index === 'number' && index >= 0 && index < CELL_COUNT && board[index] === null;

  if (!isValid) {
    const result = checkWinner(board);
    if (result.winner !== null || result.draw || isBoardFull(board)) {
      finishGame(result);
    } else {
      gameActive = false;
      renderBoard();
      setStatus('Сбой: скрипт не смог выбрать клетку. Нажмите «Новая игра».');
    }
    return;
  }

  board[index] = aiMark;

  const result = checkWinner(board);
  if (result.winner !== null || result.draw) {
    finishGame(result);
    return;
  }

  renderBoard();
  setStatus('Скрипт сходил знаком ' + aiMark + ' в клетку ' + (index + 1) +
    '. Ваш ход: ставьте ' + playerMark + '.');
}

function handleCellClick(index) {
  if (!gameActive) {
    const ended = currentResult && currentResult.winner
      ? (currentResult.winner === playerMark ? 'вы победили' : 'победил скрипт')
      : 'ничья';
    setStatus('Партия уже завершена: ' + ended + '. Нажмите «Новая игра».');
    return;
  }

  const cellIndex = Number(index);
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= CELL_COUNT) {
    setStatus('Некорректный номер клетки: ' + String(index) + '. Ожидается число 0..8.');
    return;
  }

  if (board[cellIndex] !== null) {
    setStatus('Клетка ' + (cellIndex + 1) + ' уже занята (' + board[cellIndex] +
      '). Выберите пустую клетку — ваш знак ' + playerMark + '.');
    return;
  }

  board[cellIndex] = playerMark;
  renderBoard();

  const afterPlayer = checkWinner(board);
  if (afterPlayer.winner !== null || afterPlayer.draw) {
    finishGame(afterPlayer);
    return;
  }

  playAiMove();
}

function startNewGame() {
  board = createBoard();
  playerMark = randomMark();
  aiMark = oppositeMark(playerMark);
  gameActive = true;
  currentResult = null;

  renderBoard();

  setStatus('Ваш знак — ' + markName(playerMark) + '. Скрипт играет ' + aiMark +
    ' и отвечает после вашего клика. Ваш ход.');
}

function init() {
  if (!resolveDom()) {
    return;
  }

  ensureCells();

  if (dom.newGameButton) {
    dom.newGameButton.addEventListener('click', function onNewGameClick() {
      startNewGame();
    });
  }

  startNewGame();

  if (typeof window !== 'undefined') {
    window.startNewGame = startNewGame;
    window.renderBoard = renderBoard;
    window.handleCellClick = handleCellClick;
  }
}

/* ------------------------------------------------------------------------ */
/* Поведенческий прогон вне браузера: node src/main.js (DOM-стаб)            */
/* ------------------------------------------------------------------------ */

function classListOf(node) {
  return String(node.className).split(/\s+/).filter(function (item) {
    return item.length > 0;
  });
}

function createStubElement(tagName) {
  const node = {
    tagName: String(tagName).toUpperCase(),
    children: [],
    parentNode: null,
    attributes: {},
    dataset: {},
    listeners: {},
    disabled: false,
    type: '',
    className: '',
    content: null
  };

  let text = '';

  Object.defineProperty(node, 'textContent', {
    enumerable: true,
    get: function () {
      return text;
    },
    set: function (value) {
      text = value === null || value === undefined ? '' : String(value);
      node.children.length = 0;
    }
  });

  Object.defineProperty(node, 'childElementCount', {
    enumerable: true,
    get: function () {
      return node.children.length;
    }
  });

  node.classList = {
    add: function (name) {
      const list = classListOf(node);
      if (list.indexOf(name) === -1) {
        list.push(name);
        node.className = list.join(' ');
      }
    },
    remove: function (name) {
      node.className = classListOf(node).filter(function (item) {
        return item !== name;
      }).join(' ');
    },
    contains: function (name) {
      return classListOf(node).indexOf(name) !== -1;
    },
    toggle: function (name, force) {
      const has = node.classList.contains(name);
      const want = force === undefined ? !has : Boolean(force);
      if (want) {
        node.classList.add(name);
      } else {
        node.classList.remove(name);
      }
      return want;
    }
  };

  node.setAttribute = function (name, value) {
    node.attributes[name] = String(value);
  };
  node.getAttribute = function (name) {
    return Object.prototype.hasOwnProperty.call(node.attributes, name) ? node.attributes[name] : null;
  };
  node.addEventListener = function (type, handler) {
    if (!node.listeners[type]) {
      node.listeners[type] = [];
    }
    node.listeners[type].push(handler);
  };
  node.appendChild = function (child) {
    child.parentNode = node;
    node.children.push(child);
    return child;
  };
  node.click = function () {
    const handlers = (node.listeners.click || []).slice();
    for (let i = 0; i < handlers.length; i += 1) {
      handlers[i]({ type: 'click', target: node });
    }
  };

  return node;
}

function installStubDocument() {
  const registry = Object.create(null);
  const ids = ['game-board', 'status-text', 'player-mark', 'new-game-button'];

  for (let i = 0; i < ids.length; i += 1) {
    registry[ids[i]] = createStubElement('div');
  }

  globalThis.document = {
    getElementById: function (id) {
      return Object.prototype.hasOwnProperty.call(registry, id) ? registry[id] : null;
    },
    createElement: function (tagName) {
      return createStubElement(tagName);
    }
  };

  return registry;
}

function printBoard(boardNode, title) {
  const valueAt = function (index) {
    const cell = boardNode.children[index];
    const value = cell ? cell.textContent : '';
    return value === '' ? '.' : value;
  };

  console.log('  ' + title);
  console.log('    ' + valueAt(0) + ' | ' + valueAt(1) + ' | ' + valueAt(2));
  console.log('    ---+---+---');
  console.log('    ' + valueAt(3) + ' | ' + valueAt(4) + ' | ' + valueAt(5));
  console.log('    ---+---+---');
  console.log('    ' + valueAt(6) + ' | ' + valueAt(7) + ' | ' + valueAt(8));
}

function domMatchesModel(boardNode) {
  for (let index = 0; index < CELL_COUNT; index += 1) {
    const cell = boardNode.children[index];
    const shown = cell && cell.textContent !== '' ? cell.textContent : null;
    if (shown !== board[index]) {
      return false;
    }
  }
  return true;
}

function countMark(source, mark) {
  let total = 0;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (source[index] === mark) {
      total += 1;
    }
  }
  return total;
}

function emptyCells() {
  const free = [];
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (board[index] === null) {
      free.push(index);
    }
  }
  return free;
}

function runHeadlessSelfTest() {
  const registry = installStubDocument();
  const boardNode = registry['game-board'];
  const statusNode = registry['status-text'];
  const playerMarkNode = registry['player-mark'];
  const newGameNode = registry['new-game-button'];

  const failures = [];
  const check = function (ok, message) {
    console.log((ok ? '  [ok]   ' : '  [FAIL] ') + message);
    if (!ok) {
      failures.push(message);
    }
  };

  console.log('src/main.js — поведенческий прогон: DOM-стаб + логика src/game.js');
  console.log('объявленные символы: startNewGame, renderBoard, handleCellClick');
  check(typeof startNewGame === 'function', 'startNewGame объявлена как function');
  check(typeof renderBoard === 'function', 'renderBoard объявлена как function');
  check(typeof handleCellClick === 'function', 'handleCellClick объявлена как function');

  resolveDom();
  check(dom.board === boardNode, 'узел #game-board найден через document.getElementById');
  check(dom.status === statusNode, 'узел #status-text найден через document.getElementById');
  check(dom.playerMark === playerMarkNode, 'узел #player-mark найден через document.getElementById');
  check(dom.newGameButton === newGameNode, 'узел #new-game-button найден через document.getElementById');

  console.log('\n1) знак игрока раздаётся случайно при каждом старте (X или O)');
  const startTally = { X: 0, O: 0 };
  const START_ROUNDS = 400;
  let markMismatch = 0;
  for (let round = 0; round < START_ROUNDS; round += 1) {
    startNewGame();
    if (playerMarkNode.textContent !== playerMark) {
      markMismatch += 1;
    }
    if (playerMark === 'X') {
      startTally.X += 1;
    } else if (playerMark === 'O') {
      startTally.O += 1;
    }
  }
  console.log('  ' + START_ROUNDS + ' стартов: X — ' + startTally.X + ', O — ' + startTally.O);
  check(markMismatch === 0, '#player-mark показывает выданный знак на каждом старте');
  check(startTally.X > 0 && startTally.O > 0, 'за ' + START_ROUNDS + ' стартов выпадали и X, и O');
  check(startTally.X + startTally.O === START_ROUNDS, 'каждый старт выдал ровно один знак');
  check(aiMark !== playerMark, 'скрипту достаётся противоположный знак');
  check(board.every(function (cell) { return cell === null; }), 'поле пусто после старта');
  check(boardNode.childElementCount === CELL_COUNT, 'в #game-board построено 9 клеток');
  check(domMatchesModel(boardNode), 'клетки в DOM синхронны с доской');

  console.log('\n2) клик человека ставит его знак, скрипт сразу ходит противоположным');
  startNewGame();
  const humanMark = playerMark;
  const scriptMark = aiMark;
  console.log('  знак человека: ' + humanMark + ', знак скрипта: ' + scriptMark);
  printBoard(boardNode, 'до клика:');
  handleCellClick(4);
  printBoard(boardNode, 'после клика по клетке 5 (индекс 4):');
  check(board[4] === humanMark, 'клетка 4 занята знаком человека: ' + board[4]);
  check(countMark(board, scriptMark) === 1, 'скрипт сделал ровно один ход знаком ' + scriptMark);
  check(countMark(board, humanMark) === 1, 'знак человека за этот ход поставлен один раз');
  check(domMatchesModel(boardNode), 'клетки в DOM показывают те же знаки');
  check(gameActive === true, 'партия продолжается');
  console.log('  статус: «' + statusNode.textContent + '»');
  check(/Скрипт/.test(statusNode.textContent), 'статус сообщает об ответе скрипта');

  console.log('\n3) скрипт играет на выигрыш: забирает свою линию');
  startNewGame();
  playerMark = 'X';
  aiMark = 'O';
  board = ['O', 'O', null, 'X', 'X', null, null, 'X', null];
  gameActive = true;
  currentResult = null;
  renderBoard();
  printBoard(boardNode, 'позиция (у скрипта O клетки 1,2; у человека X клетки 4,5,8):');
  playAiMove();
  printBoard(boardNode, 'после хода скрипта:');
  check(board[2] === 'O', 'скрипт занял клетку 3 и собрал линию 1-2-3');
  check(currentResult !== null && currentResult.winner === 'O', 'партия завершена победой скрипта');
  check(gameActive === false, 'поле закрыто для дальнейших ходов');
  console.log('  статус: «' + statusNode.textContent + '»');
  check(/Скрипт победил/.test(statusNode.textContent), 'итог напечатан');
  check([0, 1, 2].every(function (index) {
    return boardNode.children[index].classList.contains('winning-cell');
  }), 'выигрышная линия 1-2-3 подсвечена классом winning-cell');

  console.log('\n4) скрипт блокирует линию человека, партия заканчивается ничьей');
  startNewGame();
  playerMark = 'X';
  aiMark = 'O';
  board = ['X', 'X', null, 'O', 'X', null, 'X', 'O', 'O'];
  gameActive = true;
  currentResult = null;
  renderBoard();
  printBoard(boardNode, 'позиция (у человека X угроза клетки 3 по линиям 1-2-3 и 3-5-7):');
  playAiMove();
  printBoard(boardNode, 'после хода скрипта:');
  check(board[2] === 'O', 'скрипт заблокировал угрозу и занял клетку 3');
  check(currentResult === null && gameActive === true, 'после блока партия продолжается');
  handleCellClick(5);
  printBoard(boardNode, 'после последнего клика человека:');
  check(isBoardFull(board), 'поле заполнено');
  check(currentResult !== null && currentResult.winner === null && currentResult.draw === true, 'зафиксирована ничья');
  console.log('  статус: «' + statusNode.textContent + '»');
  check(/Ничья/.test(statusNode.textContent), 'итог ничьей напечатан');

  console.log('\n5) занятая клетка повторно не ставится');
  startNewGame();
  handleCellClick(0);
  const firstSnapshot = board.slice();
  const scriptMovesBefore = countMark(board, aiMark);
  handleCellClick(0);
  const secondSnapshot = board.slice();
  check(firstSnapshot.join('|') === secondSnapshot.join('|'), 'повторный клик по занятой клетке не изменил поле');
  check(countMark(board, aiMark) === scriptMovesBefore, 'скрипт не сделал лишнего хода');
  console.log('  статус: «' + statusNode.textContent + '»');
  check(/занята/i.test(statusNode.textContent), 'пользователь получил сообщение о занятой клетке');
  check(boardNode.children[0].disabled === true, 'занятая клетка отключена (disabled)');

  console.log('\n6) клик человека приносит победу');
  startNewGame();
  playerMark = 'X';
  aiMark = 'O';
  board = ['X', 'X', null, 'O', 'O', null, null, null, null];
  gameActive = true;
  currentResult = null;
  renderBoard();
  printBoard(boardNode, 'позиция перед кликом человека по клетке 3:');
  handleCellClick(2);
  printBoard(boardNode, 'итоговая позиция:');
  check(currentResult !== null && currentResult.winner === 'X', 'победил человек');
  check(gameActive === false, 'партия завершена');
  console.log('  статус: «' + statusNode.textContent + '»');
  check(/Победа/.test(statusNode.textContent), 'итог победы напечатан');
  const winSnapshot = board.slice();
  handleCellClick(5);
  check(board.join('|') === winSnapshot.join('|'), 'после победы клики игнорируются');
  console.log('  статус: «' + statusNode.textContent + '»');
  check(/завершена/.test(statusNode.textContent), 'на клик после партии дано пояснение');

  console.log('\n7) некорректный индекс клетки не приводит к ходу');
  startNewGame();
  const cleanSnapshot = board.slice();
  handleCellClick(9);
  check(board.join('|') === cleanSnapshot.join('|'), 'клик с индексом 9 поле не изменил');
  console.log('  статус: «' + statusNode.textContent + '»');
  check(/Некорректный/.test(statusNode.textContent), 'сообщение о некорректном номере клетки');
  handleCellClick(-1);
  check(board.join('|') === cleanSnapshot.join('|'), 'клик с индексом -1 поле не изменил');
  check(countMark(board, aiMark) === 0, 'скрипт не ответил на некорректный клик');

  console.log('\n8) кнопка «Новая игра» сбрасывает партию и заново раздаёт знак');
  startNewGame();
  handleCellClick(4);
  check(countMark(board, playerMark) === 1, 'до сброса на поле есть ход человека');
  newGameNode.click();
  printBoard(boardNode, 'поле после «Новая игра»:');
  check(board.every(function (cell) { return cell === null; }), 'поле сброшено');
  check(gameActive === true && currentResult === null, 'партия снова активна, прошлый результат сброшен');
  check(playerMarkNode.textContent === playerMark, '#player-mark показывает текущий знак игрока');
  check(boardNode.childElementCount === CELL_COUNT, 'клеток по-прежнему 9');
  const buttonTally = { X: 0, O: 0 };
  const BUTTON_ROUNDS = 300;
  for (let round = 0; round < BUTTON_ROUNDS; round += 1) {
    newGameNode.click();
    if (playerMark === 'X') {
      buttonTally.X += 1;
    } else {
      buttonTally.O += 1;
    }
  }
  console.log('  ' + BUTTON_ROUNDS + ' нажатий «Новая игра»: X — ' + buttonTally.X + ', O — ' + buttonTally.O);
  check(buttonTally.X > 0 && buttonTally.O > 0, 'после «Новая игра» знак снова раздаётся случайно');

  console.log('\n9) случайный человек против скрипта: скрипт не проигрывает');
  let humanWins = 0;
  let scriptWins = 0;
  let drawCount = 0;
  let unfinished = 0;
  const GAMES = 200;
  for (let game = 0; game < GAMES; game += 1) {
    startNewGame();
    let guard = 0;
    while (gameActive && guard < CELL_COUNT) {
      const free = emptyCells();
      if (free.length === 0) {
        break;
      }
      handleCellClick(free[Math.floor(Math.random() * free.length)]);
      guard += 1;
    }
    if (!currentResult) {
      unfinished += 1;
      continue;
    }
    if (currentResult.winner === playerMark) {
      humanWins += 1;
    } else if (currentResult.winner === aiMark) {
      scriptWins += 1;
    } else {
      drawCount += 1;
    }
  }
  console.log('  ' + GAMES + ' партий: человек — ' + humanWins + ', скрипт — ' + scriptWins +
    ', ничьих — ' + drawCount + ', не доиграно — ' + unfinished);
  check(unfinished === 0, 'каждая партия доиграна до итога');
  check(humanWins + scriptWins + drawCount === GAMES, 'все партии получили итог');
  check(humanWins === 0, 'скрипт ни разу не проиграл случайному игроку');

  console.log('\nИтого: ' + (failures.length === 0 ? 'все проверки пройдены' : failures.length + ' провалено'));
  if (failures.length > 0) {
    for (let i = 0; i < failures.length; i += 1) {
      console.log('  [FAIL] ' + failures[i]);
    }
  }
  if (typeof process !== 'undefined' && process) {
    process.exitCode = failures.length === 0 ? 0 : 1;
  }
}

if (HAS_DOCUMENT) {
  init();
} else {
  runHeadlessSelfTest();
}

export { startNewGame, renderBoard, handleCellClick };
import "./style.css";

import {
  Observable,
  fromEvent,
  interval,
  merge,
  sample,
  zip,
  bufferCount,
} from "rxjs";
import { map, filter, scan, tap } from "rxjs/operators";

////////////////// CONSTANTS ///////////////////
///////////// & TYPE DEFINITIONS ///////////////

const Viewport = {
  CANVAS_WIDTH: 200,
  CANVAS_HEIGHT: 400,
  PREVIEW_WIDTH: 160,
  PREVIEW_HEIGHT: 80,
} as const;

const Constants = {
  TICK_RATE_MS: 1,
  GRID_WIDTH: 10,
  GRID_HEIGHT: 20,
  PIECES_AMNT: 7,
  HEIGHT_OFFSET: 4,
} as const;

const Block = {
  WIDTH: Viewport.CANVAS_WIDTH / Constants.GRID_WIDTH,
  HEIGHT: Viewport.CANVAS_HEIGHT / Constants.GRID_HEIGHT,
};

type GenericFunction<T> = (arg: T) => T;

type Key =
  | "KeyS"
  | "KeyA"
  | "KeyD"
  | "KeyC"
  | "Space"
  | "KeyR"
  | "KeyT"
  | "KeyF"
  | "KeyW"
  | "Enter";

type Event = "keydown" | "keyup";

type colour =
  | "lightBlue"
  | "blue"
  | "orange"
  | "yellow"
  | "green"
  | "purple"
  | "red"
  | "grey"
  | "NA";

type cs = Readonly<{ colour: colour; isSolid: boolean }>;

type boardArray = Readonly<cs[]>;

type coordinate = Readonly<[number, number]>;

type mvblePieceCoords = Readonly<
  [coordinate, coordinate, coordinate, coordinate]
>;

type pieceName = "L" | "J" | "Z" | "S" | "l" | "O" | "T" | null;

type summonInfo = Readonly<{
  mvblePieceCoords: mvblePieceCoords;
  pieceName: pieceName;
  previewCoords: mvblePieceCoords;
  colour: colour;
  centerCoord: coordinate;
}>;

type State = Readonly<{
  mvblePiece: mvblePieceCoords;
  mvblePieceName: pieceName;
  boardState: boardArray;
  gameEnd: boolean;
  rngVal: coordinate;
  dropCounter: number;
  nextPiece: summonInfo | null;
  mvblePieceOnHold: summonInfo | null;
  pressedHold: boolean;
  dropCounterMax: number;
  centerCoord: coordinate;
  rotationState: number;
  movePieceLeft: boolean;
  movePieceRight: boolean;
  movePieceDown: boolean;
  tickCount: number;
  level: number;
  score: number;
  gameRestart: boolean;
  highScore: number;
}>;

type wallKickTestArray = Readonly<coordinate[]>;

type wallKickTestsArray = Readonly<wallKickTestArray[]>;

const seedVal1: number = new Date().getTime() + 7691891237694;

const seedVal2: number = new Date().getTime() + 9128387409731713;

const ie: cs = { colour: "NA", isSolid: false };

const mvblePieceDefault: mvblePieceCoords = [
  [0, 0],
  [0, 0],
  [0, 0],
  [0, 0],
];

const initialState: State = {
  mvblePiece: mvblePieceDefault,
  mvblePieceName: null,
  boardState: Array.from(
    {
      length:
        Constants.GRID_WIDTH *
        (Constants.GRID_HEIGHT + Constants.HEIGHT_OFFSET),
    },
    () => ie
  ),
  gameEnd: false,
  rngVal: [0, 1],
  dropCounter: 0,
  nextPiece: null,
  mvblePieceOnHold: null,
  pressedHold: false,
  dropCounterMax: 300,
  centerCoord: [0, 0],
  rotationState: 0,
  movePieceDown: false,
  movePieceLeft: false,
  movePieceRight: false,
  level: 0,
  tickCount: 0,
  score: 0,
  gameRestart: false,
  highScore: 0,
} as const;

const SquarePiece: summonInfo = {
  mvblePieceCoords: [
    [4, 0],
    [4, 1],
    [5, 0],
    [5, 1],
  ],
  pieceName: "O",
  previewCoords: [
    [1, 1],
    [1, 2],
    [2, 1],
    [2, 2],
  ],
  colour: "yellow",
  centerCoord: [4, 1],
};

const LongPiece: summonInfo = {
  mvblePieceCoords: [
    [3, 1],
    [4, 1],
    [5, 1],
    [6, 1],
  ],
  pieceName: "l",
  previewCoords: [
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
  ],
  colour: "lightBlue",
  centerCoord: [4, 1],
};

const LPiece: summonInfo = {
  mvblePieceCoords: [
    [3, 1],
    [4, 1],
    [5, 1],
    [5, 0],
  ],
  pieceName: "L",
  previewCoords: [
    [1, 0],
    [1, 1],
    [1, 2],
    [2, 2],
  ],
  colour: "orange",
  centerCoord: [4, 1],
};

const JPiece: summonInfo = {
  mvblePieceCoords: [
    [3, 0],
    [3, 1],
    [4, 1],
    [5, 1],
  ],
  pieceName: "J",
  previewCoords: [
    [1, 0],
    [1, 1],
    [1, 2],
    [0, 2],
  ],
  colour: "blue",
  centerCoord: [4, 1],
};

const SPiece: summonInfo = {
  mvblePieceCoords: [
    [4, 1],
    [5, 1],
    [5, 0],
    [6, 0],
  ],
  pieceName: "S",
  previewCoords: [
    [1, 1],
    [2, 1],
    [1, 2],
    [0, 2],
  ],
  colour: "green",
  centerCoord: [5, 1],
};

const ZPiece: summonInfo = {
  mvblePieceCoords: [
    [4, 0],
    [5, 0],
    [5, 1],
    [6, 1],
  ],
  pieceName: "Z",
  previewCoords: [
    [0, 1],
    [1, 1],
    [1, 2],
    [2, 2],
  ],
  colour: "red",
  centerCoord: [5, 1],
};

const TPiece: summonInfo = {
  mvblePieceCoords: [
    [4, 1],
    [5, 0],
    [5, 1],
    [6, 1],
  ],
  pieceName: "T",
  previewCoords: [
    [0, 1],
    [1, 1],
    [2, 1],
    [1, 2],
  ],
  colour: "purple",
  centerCoord: [5, 1],
};

const JLSTZPieceKickTests: wallKickTestsArray = [
  [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ],
  [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
  [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ],
  [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
];

const LongPieceKickTests: wallKickTestsArray = [
  [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, 0],
    [2, 0],
  ],
  [
    [-1, 0],
    [0, 0],
    [0, 0],
    [0, 1],
    [0, -2],
  ],
  [
    [-1, 1],
    [1, 1],
    [-2, 1],
    [1, 0],
    [-2, 0],
  ],
  [
    [0, 1],
    [0, 1],
    [0, 1],
    [0, -1],
    [0, 2],
  ],
];

const OPieceKickTests: wallKickTestsArray = [
  [[0, 0]],
  [[0, -1]],
  [[-1, -1]],
  [[-1, 0]],
];

const piecesArray: summonInfo[] = [
  JPiece,
  LPiece,
  LongPiece,
  SPiece,
  SquarePiece,
  TPiece,
  ZPiece,
];

////////////// UTILITY FUNCTIONS, INTERFACES AND CLASSES ////////////////

const reduceState: (s: State, action: Action) => State = (
  s: State,
  action: Action
) => action.apply(s);

interface Action {
  apply(s: State): State;
}

/**
 * - Obtained from week 4's applied task (PI approximaiton)
 * - hashes a random number given a seed, and scales it to desired value
 */
abstract class RNG {
  // LCG using GCC's constants
  private static m = 0x80000000; // 2**31
  private static a = 1103515245;
  private static c = 12345;

  public static hash = (seed: number) => (RNG.a * seed + RNG.c) % RNG.m;

  public static scale = (hash: number) =>
    Math.floor((Constants.PIECES_AMNT * hash) / RNG.m);
}

/**
 * - Obtained from week 4's applied task (PI approximaiton)
 * - produce an observable stream of random values
 */
export function createRngStreamFromSource<T>(source$: Observable<T>) {
  return function createRngStream(seed: number = 0): Observable<number> {
    const randomNumberStream: Observable<number> = source$.pipe(
      scan((acc: number) => RNG.hash(acc), seed),
      map((hashValue) => RNG.scale(hashValue))
    );

    return randomNumberStream;
  };
}

///////////////////////// HELPER FUNCTIONS /////////////////////////
//accessing/modifying board elements through index or coordinates //

const getXCoordFromIndex: (index: number) => number = (index) => index % 10;

const getYCoordFromIndex: (index: number) => number = (index) =>
  Math.floor(index / 10);

const getXYCoordFromIndex: (index: number) => coordinate = (index) =>
  [getXCoordFromIndex(index), getYCoordFromIndex(index)] as const;

const getIndexFromXandY: (x: number) => (y: number) => number = (x) => (y) =>
  x + y * 10;

const getNewPosIndexDown: (mvblePiece: mvblePieceCoords) => mvblePieceCoords = (
  mvblePiece
) => map4Coords(mvblePiece, ([x, y]) => [x, y + 1]);

const translateCoord: (
  coord: coordinate
) => (deltaX: number, deltaY: number) => coordinate =
  ([x, y]) =>
  (deltaX: number, deltaY: number) =>
    [x + deltaX, y + deltaY];

/**
 * HELPER FUNCTION: used for transforming the coordinates of the movable piece,
 * this function was useful when facing type errors when using the map function
 *
 * this function was created with the help of ChatGPT
 * SCOPE OF USE: ChatGPT was used to generate a template for creating custom map
 * functions, such that performing the operations would allow for the type to remain
 * afterwards, something which i had issues with for my type coordinate values. This
 * was then modified such that it would fit my usecase.
 *
 */
const map4Coords: <T>(
  Coords: Readonly<[T, T, T, T]>,
  f: (Coord: T) => T
) => Readonly<[T, T, T, T]> = (Coords, f) =>
  [f(Coords[0]), f(Coords[1]), f(Coords[2]), f(Coords[3])] as const;

/**
 * Updates the current and next piece of the board
 * @param s State
 * @returns State, with values of the current piece and the next piece updated
 */
const summonStartPieceAndNextPiece: (s: State) => State = (s: State): State =>
  summonNewPiece({
    ...s,
    gameEnd: true,
    nextPiece: piecesArray[s.rngVal[1]],
  })(piecesArray[s.rngVal[0]]);

/**
 * Takes in a new set of coordinates for the position of
 * the piece, and checks if the move is valid
 * @param newPosIndex vblePieceCoords
 * @param boardState boardArray
 * @returns boolean, true if the move is valud
 */
const isMoveValid: (
  newPosIndex: mvblePieceCoords,
  boardState: boardArray
) => boolean = (newPosIndex, boardState): boolean =>
  newPosIndex
    .map(
      (coords) =>
        !(
          //checks if piece is within the borders of the board
          (
            coords[0] < 0 ||
            coords[0] >= Constants.GRID_WIDTH ||
            coords[1] < 0 ||
            coords[1] >= Constants.GRID_HEIGHT + Constants.HEIGHT_OFFSET ||
            //checks if there is a piece in the given position
            boardState[getIndexFromXandY(coords[0])(coords[1])]?.isSolid !==
              false
          )
        )
    )
    .every((v) => v);

/**
 * Checks if a coordinate is part of the moveable piece
 * @param mvblePieceArr mvblePieceCoords
 * @param posArr coordinate
 * @returns boolean, true if the coordinate is a coordinate of the movable piece
 */
const isCoordWithinMvblePiece: (
  mvblePieceArr: mvblePieceCoords
) => (posArr: coordinate) => boolean =
  (mvblePieceArr: mvblePieceCoords) => (posArr: coordinate) =>
    mvblePieceArr.some((coord) =>
      coord.every((coordArr, index) => coordArr === posArr[index])
    );

/**
 * updates the information of the movable piece when summoned within the state
 * @param s State
 * @param piece summonInfo
 * @returns State, with the information of the movable piece updated
 */
const summonNewPiece: (s: State) => (piece: summonInfo) => State =
  (s: State) =>
  (piece: summonInfo): State => {
    return {
      ...s,
      mvblePieceName: piece.pieceName,
      mvblePiece: piece.mvblePieceCoords,
      centerCoord: piece.centerCoord,
      rotationState: 0,
      //updates the boardstate such that, the current piece's cell information is present
      boardState: s.boardState.map((cell, index) =>
        isCoordWithinMvblePiece(piece.mvblePieceCoords)(
          getXYCoordFromIndex(index)
        )
          ? { ...cell, colour: piece.colour }
          : cell
      ),
      nextPiece: s.nextPiece === null ? piecesArray[s.rngVal[0]] : s.nextPiece,
    };
  };

/**
 * HELPER FUNCTIONS: clearing lines on the board
 */
const calcScoreEarned: (rowsGone: number) => number = (
  rowsGone: number
): number => rowsGone * 100 + (rowsGone === 4 ? 50 : 0);
const isLineFull: (row: cs[]) => boolean = (row: cs[]): boolean =>
  row.every((cell) => cell.isSolid);
const emptyRow: (width: number) => cs[] = (width: number): cs[] =>
  Array.from({ length: width }, () => ({ colour: "NA", isSolid: false }));

/**
 * Removes the full lines within the board, and replaces the missing lines with new empty lines,
 * adds score based on the amount of lines cleared aswell.
 * @param s State
 * @returns State, with the boardstate, and the score updated
 */
const clearLineAndUpdateScore: (s: State) => State = (s: State): State => {
  /**
   * the rows variable was created with the help of ChatGPT
   *
   * SCOPE OF USE: ChatGPT was used to figure out the process
   * of creating a 2d array from my intial 1d array,
   */
  const rows: cs[][] = Array.from(
    { length: s.boardState.length / Constants.GRID_WIDTH },
    (_, i) =>
      s.boardState.slice(
        i * Constants.GRID_WIDTH,
        (i + 1) * Constants.GRID_WIDTH
      )
  );
  const remainingRows: cs[][] = rows.filter((row) => !isLineFull(row));
  const missingRowsCount: number =
    Constants.GRID_HEIGHT + Constants.HEIGHT_OFFSET - remainingRows.length;

  return {
    ...s,
    boardState: [
      //lines are removed starting AFTER the first four rows(out of bounds, where pieces spawn)
      ...remainingRows.slice(0, 4),
      ...Array.from({ length: missingRowsCount }, () =>
        emptyRow(Constants.GRID_WIDTH)
      ),
      ...remainingRows.slice(4),
    ].flat(),
    score: s.score + calcScoreEarned(missingRowsCount),
  };
};

/**
 * Solidifies pieces on the board (they are now clearable and no longer movable)
 * @param s State
 * @returns State, with cells that contain a colour(that is not grey, solidified)
 */
const solidifyBoard: (s: State) => State = (s: State): State => {
  return {
    ...s,
    boardState: s.boardState.map((cell) =>
      cell.colour === "grey"
        ? { colour: "NA", isSolid: false }
        : cell.colour !== "NA"
        ? { ...cell, isSolid: true }
        : cell
    ),
  };
};

/**
 * sets the name of the movable piece to null,
 * along with updating the baordstate to remove the movable piece
 * @param s State
 * @returns State, with moveable piece removed
 */
const removeCurrentPiece: (s: State) => State = (s: State): State => {
  return {
    ...s,
    boardState: s.boardState.map((cell) =>
      cell.colour !== "NA" && cell.isSolid == false
        ? { ...cell, colour: "NA" }
        : cell
    ),
    mvblePieceName: null,
  };
};

/**
 * Updates the position of the movable piece within the baord
 * @param s State
 * @param newPosArr mvblePieceCoords
 * @returns boardArray, with the location of the movable piece updated to new position
 */
const updateboardArray: (
  s: State,
  newPosArr: mvblePieceCoords
) => boardArray = (s: State, newPosArr: mvblePieceCoords): boardArray => {
  const currentPieceIndex: number[] = s.mvblePiece.map((value) =>
    getIndexFromXandY(value[0])(value[1])
  );

  const pieceStateInfo: cs[] = currentPieceIndex.map(
    (value) => s.boardState[value]
  );

  const newPieceIndex: number[] = newPosArr.map(([x, y]) =>
    getIndexFromXandY(x)(y)
  );

  return s.boardState.map((cell, cellIndex) =>
    newPieceIndex.includes(cellIndex)
      ? pieceStateInfo[newPieceIndex.indexOf(cellIndex)]
      : currentPieceIndex.includes(cellIndex)
      ? { isSolid: false, colour: "NA" }
      : cell
  );
};

/**
 * Updates the position of the ghost piece within the board
 * @param s State
 * @returns State with the location of the movable piece updated to new position
 */
const updateGhost: (s: State) => State = (s: State): State => {
  const newPosIndexArr: number[] = dropPos(s.mvblePiece)(s).map(([x, y]) =>
    getIndexFromXandY(x)(y)
  );

  const onMvblePiece: (index: number) => boolean = (index: number) =>
    isCoordWithinMvblePiece(s.mvblePiece)(getXYCoordFromIndex(index));

  const isOldGhostPos: (cell: cs) => boolean = (cell: cs) =>
    cell.isSolid === false && cell.colour === "grey";

  return {
    ...s,
    boardState: s.boardState.map((cell, cellIndex) =>
      onMvblePiece(cellIndex)
        ? cell
        : newPosIndexArr.includes(cellIndex)
        ? { ...cell, colour: "grey" }
        : isOldGhostPos(cell)
        ? { ...cell, colour: "NA" }
        : cell
    ),
  };
};

/**
 * moves the mvble piece, if the movement is valid (not out of bounds, not overlapping
 * another piece)
 * @param s State
 * @param deltaX number
 * @param deltaY number
 * @returns State the information aobut the movable piece updated
 */
const movePiece: (s: State, deltaX: number, deltaY: number) => State = (
  s: State,
  deltaX: number,
  deltaY: number
): State => {
  const newMvblePieceCoords: mvblePieceCoords = map4Coords(
    s.mvblePiece,
    ([x, y]) => [x + deltaX, y + deltaY]
  );
  const newCenterCoord: coordinate = translateCoord(s.centerCoord)(
    deltaX,
    deltaY
  );

  return !isMoveValid(newMvblePieceCoords, s.boardState)
    ? s
    : {
        ...s,
        boardState: updateboardArray(s, newMvblePieceCoords),
        mvblePiece: newMvblePieceCoords,
        centerCoord: newCenterCoord,
      };
};

/**
 * HELPER FUNCTIONS: 2 seperate functions handle sideways
 * and downwards input, this is so that downwards input
 * are still valid even when hugging a wall with sideways input
 */
const moveSideWaysInput: (s: State) => State = (s: State): State => {
  if (s.movePieceLeft && s.tickCount % 15 === 0) return movePiece(s, -1, 0);
  if (s.movePieceRight && s.tickCount % 15 === 0) return movePiece(s, 1, 0);
  return s;
};
const moveDownWardsInput: (s: State) => State = (s: State): State => {
  if (s.movePieceDown && s.tickCount % 15 === 0) return movePiece(s, 0, 1);
  return s;
};

/**
 * HELPER FUNCTIONS: recursively moves the piece down until it no longer can,
 * returns the coordinates of the lowest possible drop position
 */
const dropPos: (
  mvblePieceCoords: mvblePieceCoords
) => (state: State) => mvblePieceCoords =
  (mvblePieceCoords: mvblePieceCoords) =>
  (state: State): mvblePieceCoords =>
    isMoveValid(getNewPosIndexDown(mvblePieceCoords), state.boardState)
      ? dropPos(getNewPosIndexDown(mvblePieceCoords))(state)
      : mvblePieceCoords;

const rotatePiece: (
  mvblePieceArr: mvblePieceCoords
) => (
  centerCoords: coordinate
) => (rotateClockWise: Boolean) => mvblePieceCoords =
  (mvblePieceArr: mvblePieceCoords) =>
  (centerCoords: coordinate) =>
  (rotateClockWise: Boolean): mvblePieceCoords => {
    //centers the coordinates to origin based on the
    //centerPoint, and flips the coordinates in the y axis
    //flipping in the y coordinate is done, to account for
    //the fact that in this implementation, downwards is
    //is positive when traversing the array.
    const centeredAndOriented: mvblePieceCoords = map4Coords(
      mvblePieceArr,
      ([x, y]) => [x - centerCoords[0], (y - centerCoords[1]) * -1] as const
    );

    //Performs matrix rotation around the center point of the piece
    const rotated: mvblePieceCoords = map4Coords(
      centeredAndOriented,
      ([x, y]) => (rotateClockWise ? [y, -x] : [-y, x])
    );

    //Places the piece back in the right coordinates, and flips in the y direction again
    const repositionAndOrient: mvblePieceCoords = map4Coords(
      rotated,
      ([x, y]) => [x + centerCoords[0], y * -1 + centerCoords[1]] as const
    );

    return repositionAndOrient;
  };

/**
 * performs a wall kick check, and updates the state information to account for the
 * new position of the movable piece
 *
 * FOR MORE INFORMATION ABOUT HOW THE WALL KICK ROTATIONS ARE CALCULATED, SEE:
 * https://tetris.wiki/Super_Rotation_System, "How Guideline SRS Really Works"
 *
 * @param s State
 * @param rotatedPos mvblePieceCoords
 * @param newRotationState number
 * @returns State, with updated position of the movable piece
 */
const wallKickCheck: (
  s: State
) => (rotatedPos: mvblePieceCoords) => (newRotationState: number) => State =
  (s: State) =>
  (rotatedPos: mvblePieceCoords) =>
  (newRotationState: number): State => {
    //sets value of the kicktestarray for the old rotation state based on piece type
    const initialPos: wallKickTestArray =
      s.mvblePieceName === "l"
        ? LongPieceKickTests[s.rotationState]
        : s.mvblePieceName === "O"
        ? OPieceKickTests[s.rotationState]
        : JLSTZPieceKickTests[s.rotationState];

    //sets value of the kicktestarray for the new rotation state based on piece type
    const newPos: wallKickTestArray =
      s.mvblePieceName === "l"
        ? LongPieceKickTests[newRotationState]
        : s.mvblePieceName === "O"
        ? OPieceKickTests[newRotationState]
        : JLSTZPieceKickTests[newRotationState];

    //subtract coordinates of the old state wallKickTestArray
    //from the coordinates of the new states wallKickTestArray
    const calculatedOffsets: wallKickTestArray = initialPos.map(
      ([x, y], index) => [x - newPos[index][0], (y - newPos[index][1]) * -1]
    );

    //from the previously subtracted array of positions, find the first offset that is valid
    const newReturnOffset: coordinate | undefined = calculatedOffsets.find(
      ([xOffset, yOffset]) =>
        isMoveValid(
          map4Coords(rotatedPos, ([x, y]) => [x + xOffset, y + yOffset]),
          s.boardState
        )
    );

    //if none are valid, return early, without performing any changes
    //if rotation is valid, update all necessary information,
    //boardstate, moveable piece info, etc...
    return newReturnOffset === undefined
      ? s
      : {
          ...s,
          boardState: updateboardArray(
            s,
            map4Coords(rotatedPos, ([x, y]) => [
              x + newReturnOffset[0],
              y + newReturnOffset[1],
            ])
          ),
          mvblePiece: map4Coords(
            rotatedPos,
            ([x, y]) =>
              [x + newReturnOffset[0], y + newReturnOffset[1]] as const
          ),
          rotationState: newRotationState,
          centerCoord: [
            s.centerCoord[0] + newReturnOffset[0],
            s.centerCoord[1] + newReturnOffset[1],
          ],
        };
  };

//the speed at which the piece is moved down is dependent on the level
const movePieceDown: (s: State) => State = (s: State) =>
  //of speed of moving piece exceeds tick, set the speed to the speed of tick
  s.tickCount % (260 - 20 * s.level > 0 ? 260 - 20 * s.level : 1) === 0
    ? movePiece(s, 0, 1)
    : s;

const updateLevel: (s: State) => State = (s: State) => {
  return { ...s, level: Math.floor(s.score / 500) };
};

const gameRestartCheck: (s: State) => State = (s: State) => {
  return s.gameRestart === true
    ? { ...initialState, highScore: s.highScore, rngVal: s.rngVal }
    : s;
};
/**
 * This function will take a state as first parameter, and can take
 * an arbitrary amount of functions that act on state, recursively
 * transforming the state, and returning the finally value once all
 * the functions are applied
 *
 * this function was created with the help of ChatGPT
 * SCOPE OF USE: ChatGPT was used to generate a template for creating
 * a function that could take in, as first parameter an object, and
 * for the remaining parameters, functions that would sequentially
 * transform said object, this was then modified to fit my use case.
 *
 * @param s State
 * @param actions ActionFunction[]
 * @returns State, with all actions applied to the state
 */

const performActions: <T>(state: T, ...actions: GenericFunction<T>[]) => T = <
  T
>(
  state: T,
  ...actions: GenericFunction<T>[]
): T => {
  return actions.length === 0
    ? state
    : performActions(actions[0](state), ...actions.slice(1));
};

//////////////// ACTION CLASSES //////////////////

class UpdateRngVal implements Action {
  constructor(public readonly newRngVal: [number, number]) {}

  apply: (s: State) => State = (s: State) => {
    return { ...s, rngVal: this.newRngVal };
  };
}

class HoldPiece implements Action {
  apply: (s: State) => State = (s: State) =>
    s.pressedHold === false
      ? s.mvblePieceOnHold === null
        ? //if i havent pressed hold yet and there is nothing on hold
          //set the necessary values for the movable piece within the state
          //and summon a new piece
          summonNewPiece({
            ...removeCurrentPiece(s),
            rotationState: 0,
            mvblePiece: s.nextPiece
              ? s.nextPiece.mvblePieceCoords
              : mvblePieceDefault,
            nextPiece: null,
            mvblePieceOnHold: piecesArray.filter(
              (x) => s.mvblePieceName === x.pieceName
            )[0],
            pressedHold: true,
          })(s.nextPiece ? s.nextPiece : LPiece)
        : //if i havent pressed hold yet and there is something on hold,
          //swap the values of both
          summonNewPiece({
            ...removeCurrentPiece(s),
            mvblePieceOnHold: piecesArray.filter(
              (x) => s.mvblePieceName === x.pieceName
            )[0],
            rotationState: 0,
            pressedHold: true,
          })(s.mvblePieceOnHold)
      : s;
}

class MoveCurrent implements Action {
  constructor(
    public readonly moveDown: boolean,
    public readonly moveLeft: boolean,
    public readonly moveRight: boolean
  ) {}

  apply: (s: State) => State = (s: State) => {
    return {
      ...s,
      movePieceLeft: this.moveLeft,
      movePieceRight: this.moveRight,
      movePieceDown: this.moveDown,
    };
  };
}

class DropPiece implements Action {
  apply: (s: State) => State = (s: State) => {
    return {
      ...s,
      boardState: updateboardArray(s, dropPos(s.mvblePiece)(s)),
      mvblePiece: dropPos(s.mvblePiece)(s),
      dropCounter: s.dropCounterMax,
    };
  };
}

class RotatePieceClockwise implements Action {
  constructor(public readonly clockWise: boolean) {}

  apply: (s: State) => State = (s: State) => {
    return s.mvblePiece === mvblePieceDefault
      ? s
      : {
          ...wallKickCheck(s)(
            rotatePiece(s.mvblePiece)(s.centerCoord)(this.clockWise)
          )(
            this.clockWise
              ? //changes the rotation state based on the type of rotation performed,
                //values cycle from 0 - 3, piece starts at value 0, if movement is clockwise
                //add 1, if movement is counterclockwise, minus 1
                (s.rotationState + 1) % 4
              : (s.rotationState + 3) % 4
          ),
        };
  };
}

class restartGame implements Action {
  constructor(public readonly restart: boolean) {}

  apply: (s: State) => State = (s: State) => {
    return { ...s, gameRestart: this.restart };
  };
}

class TickAction implements Action {
  constructor(public readonly tickStep: number) {}

  apply: (initialState: State) => State = (initialState: State) => {
    const startOfGame: (s: State) => boolean = (s: State) =>
      s.nextPiece === null && s.mvblePiece === mvblePieceDefault;
    const cantGoDown: (s: State) => boolean = (s: State) =>
      !isMoveValid(getNewPosIndexDown(s.mvblePiece), s.boardState);
    const solidInOutOfBounds: (s: State) => boolean = (s: State) =>
      s.boardState.slice(0, 40).some((elem) => elem.isSolid);
    const pieceDropped: (s: State) => boolean = (s: State) =>
      s.mvblePiece === mvblePieceDefault ||
      (cantGoDown(s) && s.dropCounter >= s.dropCounterMax);

    //performs transformation to state in the order it is in
    //within the function parameters (sequentially transforms the state)
    const onTick: State = performActions(
      initialState,
      (s) => {
        //tickcount is capped at 1000 incase the value become arbitrarily large
        return { ...s, tickCount: (s.tickCount + this.tickStep) % 1000 };
      },
      (s) => (solidInOutOfBounds(s) ? { ...s, gameEnd: true } : s),
      (s) => (startOfGame(s) ? summonStartPieceAndNextPiece(s) : s),
      (s) =>
        s.nextPiece === null
          ? { ...s, nextPiece: piecesArray[s.rngVal[0]] }
          : s,
      (s) =>
        cantGoDown(s)
          ? //if the piece can no longer go down, increase the value of drop counter
            //when drop counter meets a certain tick threshhold, the piece is locked
            { ...s, dropCounter: s.dropCounter + this.tickStep }
          : s,
      (s) => movePieceDown(s),
      (s) => moveDownWardsInput(s),
      (s) => moveSideWaysInput(s),
      (s) => updateLevel(s),
      (s) => updateGhost(s),
      (s) => gameRestartCheck(s)
    );

    //performs the following transformations when a piece is dropped, if not return onTick as is
    const newTickState: State = pieceDropped(onTick)
      ? performActions(
          onTick,
          (s) => solidifyBoard(s),
          (s) => clearLineAndUpdateScore(s),
          (s) => {
            // updates the highscore when needed
            return {
              ...s,
              highScore: s.score > s.highScore ? s.score : s.highScore,
            };
          },
          (s) =>
            summonNewPiece(s)(
              s.nextPiece ? s.nextPiece : piecesArray[s.rngVal[0]]
            ),
          (s) => {
            return {
              ...s,
              dropCounter: 0,
              nextPiece: null,
              pressedHold: false,
            };
          }
        )
      : onTick;

    //the boardState is updated after all the changes
    //performed within every tick is accounted for
    return {
      ...newTickState,
      boardState: updateboardArray(newTickState, newTickState.mvblePiece),
    };
  };
}

///////////////// RENDERING (SIDE EFFECTS) ////////////////////

/**
 * Displays a SVG element on the canvas. Brings to foreground.
 * @param elem SVG element to display
 */
const show: (elem: SVGGraphicsElement) => void = (elem: SVGGraphicsElement) => {
  elem.setAttribute("visibility", "visible");
  elem.parentNode!.appendChild(elem);
};

/**
 * Hides a SVG element on the canvas.
 * @param elem SVG element to hide
 */
const hide: (elem: SVGGraphicsElement) => void = (elem: SVGGraphicsElement) =>
  elem.setAttribute("visibility", "hidden");

/**
 * Creates an SVG element with the given properties.
 *
 * See https://developer.mozilla.org/en-US/docs/Web/SVG/Element for valid
 * element names and properties.
 *
 * @param namespace Namespace of the SVG element
 * @param name SVGElement name
 * @param props Properties to set on the SVG element
 * @returns SVG element
 */
const createSvgElement: (
  namespace: string | null,
  name: string,
  props?: Record<string, string>
) => SVGElement = (
  namespace: string | null,
  name: string,
  props: Record<string, string> = {}
) => {
  const elem: SVGElement = document.createElementNS(
    namespace,
    name
  ) as SVGElement;
  Object.entries(props).forEach(([k, v]) => elem.setAttribute(k, v));
  return elem;
};

/**
 * This is the function called on page load. Your main game loop
 * should be called here.
 */
export function main() {
  // Canvas elements
  const svg: SVGGraphicsElement & HTMLElement = document.querySelector(
    "#svgCanvas"
  ) as SVGGraphicsElement & HTMLElement;
  const preview: SVGGraphicsElement & HTMLElement = document.querySelector(
    "#svgPreview"
  ) as SVGGraphicsElement & HTMLElement;
  const gameover: SVGGraphicsElement & HTMLElement = document.querySelector(
    "#gameOver"
  ) as SVGGraphicsElement & HTMLElement;

  const container: HTMLElement = document.querySelector("#main") as HTMLElement;

  svg.setAttribute("height", `${Viewport.CANVAS_HEIGHT}`);
  svg.setAttribute("width", `${Viewport.CANVAS_WIDTH}`);
  preview.setAttribute("height", `${Viewport.PREVIEW_HEIGHT}`);
  preview.setAttribute("width", `${Viewport.PREVIEW_WIDTH}`);

  // Text fields
  const levelText: HTMLElement = document.querySelector(
    "#levelText"
  ) as HTMLElement;
  const scoreText: HTMLElement = document.querySelector(
    "#scoreText"
  ) as HTMLElement;
  const highScoreText: HTMLElement = document.querySelector(
    "#highScoreText"
  ) as HTMLElement;

  /**
   * Renders the current state to the canvas.
   *
   * In MVC terms, this updates the View using the Model.
   *
   * @param s Current state
   */
  const render: (s: State) => void = (s: State) => {
    // Clear the existing SVG children on the game board that
    //is not the gameover screen
    Array.from(svg.childNodes).forEach((child) => {
      if (child !== gameover) {
        svg.removeChild(child);
      }
    });

    // Clear the existing SVG children on the preview board
    Array.from(preview.childNodes).forEach((child) =>
      preview.removeChild(child)
    );

    // Loop through the entire boardState, and update accordingly according to the new state
    s.boardState.forEach((cell, cellIndex) => {
      //pieces out of bounds do not need to be rendered
      if (cellIndex < 40) return;

      if (cell && cell.colour !== "NA") {
        // Create an SVG element for each non-"NA" coloured cell
        const cube: SVGElement = createSvgElement(svg.namespaceURI, "rect", {
          height: `${Block.HEIGHT}`,
          width: `${Block.WIDTH}`,
          x: `${Block.WIDTH * (cellIndex % 10)}`,
          y: `${
            //an offset is given to the y values to account for the
            //out of bounds area on top of the game board
            Block.HEIGHT *
            (Math.floor(cellIndex / 10) - Constants.HEIGHT_OFFSET)
          }`,
          style: `fill: ${cell.colour}`,
        });
        svg.appendChild(cube);
      }
    });

    // updates all the SVG elements in relation to the next piece for the preview screen
    s.nextPiece?.previewCoords.forEach((coords, i) => {
      // Add a block to the preview canvas
      const cubePreview: SVGElement = createSvgElement(
        preview.namespaceURI,
        "rect",
        {
          height: `${Block.HEIGHT}`,
          width: `${Block.WIDTH}`,
          x: `${Block.WIDTH * coords[0]}`,
          y: `${Block.HEIGHT * coords[1]}`,
          style: "fill: " + s.nextPiece?.colour,
        }
      );
      preview.appendChild(cubePreview);
    });

    // updates all the SVG elements in relation to the piece being held for the preview screen
    s.mvblePieceOnHold?.previewCoords.forEach((coords, i) => {
      // Add a block to the preview canvas
      const cubePreview: SVGElement = createSvgElement(
        preview.namespaceURI,
        "rect",
        {
          height: `${Block.HEIGHT}`,
          width: `${Block.WIDTH}`,
          x: `${Block.WIDTH * (coords[0] + Constants.HEIGHT_OFFSET)}`,
          y: `${Block.HEIGHT * coords[1]}`,
          style: "fill: " + s.mvblePieceOnHold?.colour,
        }
      );
      preview.appendChild(cubePreview);
    });

    //updates all text information with the screen
    scoreText.textContent = String(s.score);
    levelText.textContent = String(s.level);
    highScoreText.textContent = String(s.highScore);
  };

  ///////////////////// OBSERVABLES ////////////////////////

  //// USER INPUTS /////
  const key$: (e: Event, k: Key) => Observable<KeyboardEvent> = (
    e: Event,
    k: Key
  ) =>
    fromEvent<KeyboardEvent>(document, e).pipe(
      filter(({ code }) => code === k),
      filter(({ repeat }) => !repeat)
    );
  const leftStart$: Observable<KeyboardEvent> = key$("keydown", "KeyA");
  const rightStart$: Observable<KeyboardEvent> = key$("keydown", "KeyD");
  const downStart$: Observable<KeyboardEvent> = key$("keydown", "KeyS");
  const leftDone$: Observable<KeyboardEvent> = key$("keyup", "KeyA");
  const rightDone$: Observable<KeyboardEvent> = key$("keyup", "KeyD");
  const downDone$: Observable<KeyboardEvent> = key$("keyup", "KeyS");
  const downLeftRight$: Observable<MoveCurrent> = merge(
    leftStart$,
    rightStart$,
    downStart$,
    leftDone$,
    rightDone$,
    downDone$
  ).pipe(
    scan(
      (acc, event) => {
        //Updates all the information about what keys are being pressed in relation to movement
        //such that the actions are not performed directly based on the streams of the input,
        //if move actions were performed directly based on thier respective input streams, it would
        // not be possible to perform 2 movement actions at once, and would make for more jitery controls
        if (event.code === "KeyA" && event.type === "keydown")
          return { ...acc, left: true };
        if (event.code === "KeyS" && event.type === "keydown")
          return { ...acc, down: true };
        if (event.code === "KeyD" && event.type === "keydown")
          return { ...acc, right: true };
        if (event.code === "KeyA" && event.type === "keyup")
          return { ...acc, left: false };
        if (event.code === "KeyS" && event.type === "keyup")
          return { ...acc, down: false };
        if (event.code === "KeyD" && event.type === "keyup")
          return { ...acc, right: false };
        return acc;
      },
      { left: false, right: false, down: false }
    ),
    //The following commented out block of code was utilised for bug fixing
    // tap(stateBeforeMap => {
    //   console.log("State before map:", stateBeforeMap);
    // }),
    map((move) => new MoveCurrent(move.down, move.left, move.right))
  );

  //performs different actions based on the keys that are pressed
  const fStart$: Observable<HoldPiece> = key$("keydown", "KeyF").pipe(
    map((_) => new HoldPiece())
  );
  const EnterStart$: Observable<restartGame> = key$("keydown", "Enter").pipe(
    map((_) => new restartGame(true))
  );
  const rStart$: Observable<RotatePieceClockwise> = key$(
    "keydown",
    "KeyR"
  ).pipe(map((_) => new RotatePieceClockwise(true)));
  const tStart$: Observable<RotatePieceClockwise> = key$(
    "keydown",
    "KeyT"
  ).pipe(map((_) => new RotatePieceClockwise(false)));
  const wStart$: Observable<DropPiece> = key$("keydown", "KeyW").pipe(
    map((_) => new DropPiece())
  );

  /** Determines the rate of time steps */
  const tick$: Observable<number> = interval(Constants.TICK_RATE_MS);
  const tickAction$: Observable<TickAction> = tick$.pipe(
    map(() => new TickAction(1))
  );

  //seed values are declared outside of the main game loop to best
  //adhere to functional programming principles(retaining functional purity)
  const rngStream$: (seed?: number) => Observable<number> =
    createRngStreamFromSource(interval(3));
  const rngStreamTwo$: (seed?: number) => Observable<number> =
    createRngStreamFromSource(interval(7));
  const rngValUpdate$: Observable<UpdateRngVal> = zip(
    rngStream$(seedVal1),
    rngStreamTwo$(seedVal2)
  ).pipe(map(([num1, num2]) => new UpdateRngVal([num1, num2])));

  ///////////// MAIN STATE STREAM ////////////////

  const source$ = merge(
    tickAction$,
    tStart$,
    rStart$,
    EnterStart$,
    downLeftRight$,
    fStart$,
    wStart$,
    rngValUpdate$
  )
    .pipe(
      scan(reduceState, initialState),

      //The use of sample ensures that the game is being rendered at only every tick,
      //this allows for a much more smoother gameplay experience and less jitery visuals
      //(as opposed to all observables being rendered when an observable emission occurs)
      sample(tickAction$),
      //bufferCount collects every 10 ticks, emtting once the buffer is full
      bufferCount(5),
      //collects the last element of the buffer count
      map((tickStates) => tickStates[tickStates.length - 1])
      //this process ensures that only every 10 ticks is being rendered, in order to reduce
      //the amount of information that needs to be rendered for a giving timeframe,
      //rendering every tick may hinder performace.
    )
    .subscribe((s: State) => {
      render(s);
      if (s.gameEnd) {
        //when the game has ended, render only the highscore
        render({ ...initialState, highScore: s.highScore });
        show(gameover);
      } else {
        hide(gameover);
      }
    });
}

// The following simply runs your main function on window load.  Make sure to leave it in place.
if (typeof window !== "undefined") {
  window.onload = () => {
    main();
  };
}

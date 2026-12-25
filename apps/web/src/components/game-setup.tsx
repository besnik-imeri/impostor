import {
  AVATARS,
  PLAYER_COLORS,
  PLAYER_LIMITS,
  ROUND_LIMITS,
  WORD_CATEGORIES,
  type RoomConfig
} from "@impostor/domain";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dices,
  LayoutGrid,
  Palette,
  Rotate3d,
  SlidersHorizontal
} from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import { AvatarMark } from "./avatar-mark";
import { CharacterStage } from "./character-stage";
import { Button, Dialog } from "./game-ui";
import { SegmentedControl } from "./segmented-control";
import { getAvatarLabel } from "../lib/avatars";
import type { JoinRoomInput } from "../lib/api";

const modes = [
  { label: "Accusation", value: "accusation" },
  { label: "Suspicion", value: "suspicion" }
] as const;

export function ConfigFields({
  config,
  currentPlayers = 0,
  progressive = false,
  onChange
}: {
  config: RoomConfig;
  currentPlayers?: number;
  progressive?: boolean;
  onChange: (config: RoomConfig) => void;
}) {
  const settings = (
    <div className="config-grid">
      <label className="field category-field">
        <span>Word category</span>
        <select
          value={config.categoryId}
          onChange={(event) => onChange({ ...config, categoryId: event.target.value })}
        >
          {WORD_CATEGORIES.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label="Max players"
        value={config.maxPlayers}
        min={Math.max(PLAYER_LIMITS.min, currentPlayers)}
        max={PLAYER_LIMITS.max}
        onChange={(maxPlayers) => onChange({ ...config, maxPlayers })}
      />
      <NumberField
        label="Rounds"
        value={config.roundCount}
        min={ROUND_LIMITS.minCount}
        max={ROUND_LIMITS.maxCount}
        onChange={(roundCount) => onChange({ ...config, roundCount })}
      />
      <NumberField
        label="Round seconds"
        value={config.roundDurationSeconds}
        min={ROUND_LIMITS.minDurationSeconds}
        max={ROUND_LIMITS.maxDurationSeconds}
        onChange={(roundDurationSeconds) => onChange({ ...config, roundDurationSeconds })}
      />
    </div>
  );
  return (
    <div className={`config-fields ${progressive ? "config-fields--progressive" : ""}`}>
      <SegmentedControl
        label="Game mode"
        options={modes}
        value={config.mode}
        onChange={(mode) => onChange({ ...config, mode })}
      />
      {progressive ? (
        <>
          <p className="mode-explanation">
            {config.mode === "accusation"
              ? "A confirmed accusation ends the round."
              : "Everyone sees your locked guess. Accusations end the round."}
          </p>
          <details className="setup-settings">
            <summary>
              <SlidersHorizontal size={17} aria-hidden="true" />
              <span>Customize settings</span>
              <ChevronDown size={18} aria-hidden="true" />
              <span className="setup-defaults">
                {WORD_CATEGORIES.find((category) => category.id === config.categoryId)?.label} ·{" "}
                {config.maxPlayers} players max · {config.roundCount}{" "}
                {config.roundCount === 1 ? "round" : "rounds"} · {config.roundDurationSeconds}s
              </span>
            </summary>
            {settings}
          </details>
        </>
      ) : (
        settings
      )}
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        required
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export function NicknameField({
  profile,
  onChange
}: {
  profile: JoinRoomInput;
  onChange: (profile: JoinRoomInput) => void;
}) {
  const labelId = useId();
  const helpId = useId();
  const errorId = useId();
  const [interacted, setInteracted] = useState(false);
  const invalid = interacted && profile.nickname.trim().length < 2;
  return (
    <label className="field">
      <span id={labelId}>Nickname</span>
      <input
        aria-labelledby={labelId}
        aria-describedby={`${helpId}${invalid ? ` ${errorId}` : ""}`}
        aria-invalid={invalid || undefined}
        required
        autoComplete="nickname"
        placeholder="Your table name"
        minLength={2}
        maxLength={24}
        value={profile.nickname}
        onChange={(event) => {
          setInteracted(true);
          onChange({ ...profile, nickname: event.target.value });
        }}
        onBlur={() => setInteracted(true)}
      />
      <small id={helpId}>2–24 characters. Use a name your group recognizes.</small>
      {invalid ? (
        <small className="field-error" id={errorId} role="status">
          Enter at least 2 non-space characters.
        </small>
      ) : null}
    </label>
  );
}

const colorNames = [
  "Blue",
  "Coral",
  "Mint",
  "Orange",
  "Violet",
  "Cyan",
  "Crimson",
  "Indigo",
  "Green",
  "Purple",
  "Teal",
  "Amber"
];

export function CharacterPicker({
  profile,
  disabled,
  onChange
}: {
  profile: JoinRoomInput;
  disabled: boolean;
  onChange: (profile: JoinRoomInput) => void;
}) {
  const [dialog, setDialog] = useState<"character" | "color">();
  const index = AVATARS.findIndex((avatar) => avatar === profile.avatar);
  const select = (i: number) => {
    const avatar = AVATARS[(i + AVATARS.length) % AVATARS.length];
    if (avatar) onChange({ ...profile, avatar });
    setDialog(undefined);
  };
  const choices = (
    <div className="avatar-picker" role="group" aria-label="Characters">
      {AVATARS.map((avatar, i) => (
        <button
          type="button"
          key={avatar}
          aria-label={`Use ${getAvatarLabel(avatar)}`}
          title={getAvatarLabel(avatar)}
          aria-pressed={profile.avatar === avatar}
          onClick={() => select(i)}
        >
          <AvatarMark avatar={avatar} color={profile.color} size="picker" />
        </button>
      ))}
      <button
        type="button"
        className="random-character"
        title="Random character"
        aria-label="Random character"
        onClick={() => select(index + 1 + Math.floor(Math.random() * (AVATARS.length - 1)))}
      >
        <Dices size={24} aria-hidden="true" />
        <span>Random character</span>
      </button>
    </div>
  );
  return (
    <fieldset
      className="field-group character-picker"
      style={{ "--player-color": profile.color } as CSSProperties}
      disabled={disabled}
    >
      <legend className="sr-only">Choose your character</legend>
      <div className="character-view">
        <CharacterStage className="character-display" avatars={[profile.avatar]} interactive />
        <Button
          type="button"
          variant="quiet"
          className="character-prev"
          aria-label="Previous character"
          onClick={() => select(index - 1)}
        >
          <ChevronLeft size={24} aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="quiet"
          className="character-next"
          aria-label="Next character"
          onClick={() => select(index + 1)}
        >
          <ChevronRight size={24} aria-hidden="true" />
        </Button>
      </div>
      <div className="character-caption">
        <span className="character-count" aria-hidden="true">
          {String(index + 1).padStart(2, "0")} <span>/ {AVATARS.length}</span>
        </span>
        <Button
          type="button"
          variant="quiet"
          className="character-browse"
          aria-haspopup="dialog"
          aria-label="Choose your character"
          onClick={() => setDialog("character")}
        >
          <LayoutGrid size={21} aria-hidden="true" />
        </Button>
        <div className="character-name">
          <strong role="status">{getAvatarLabel(profile.avatar)}</strong>
          <span className="rotate-hint" aria-hidden="true">
            <Rotate3d size={15} /> Drag to rotate
          </span>
        </div>
        <Button
          type="button"
          variant="quiet"
          className="character-color"
          aria-haspopup="dialog"
          aria-label={`Player color, ${colorNames[PLAYER_COLORS.indexOf(profile.color)]}`}
          title="Change player color"
          onClick={() => setDialog("color")}
        >
          <Palette size={20} aria-hidden="true" />
        </Button>
      </div>
      {choices}
      {dialog === "character" && (
        <Dialog title="Choose your character" onClose={() => setDialog(undefined)}>
          {choices}
        </Dialog>
      )}
      {dialog === "color" && (
        <Dialog title="Player color" onClose={() => setDialog(undefined)}>
          <div className="color-picker">
            {PLAYER_COLORS.map((color, index) => (
              <button
                type="button"
                key={color}
                aria-label={`Use player color ${index + 1}, ${colorNames[index]}`}
                title={colorNames[index]}
                aria-pressed={profile.color === color}
                style={{ "--swatch": color } as CSSProperties}
                onClick={() => {
                  onChange({ ...profile, color });
                  setDialog(undefined);
                }}
              >
                {profile.color === color ? <Check size={18} aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </fieldset>
  );
}

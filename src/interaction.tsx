// Button and Alert follow shadcn/ui's new-york-v4 registry components.
// Adapted to NOESIS tokens and Animate UI primitives. See docs/shadcn-license.txt.
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import {
  Button as Press,
  type ButtonProps,
} from "@animate-ui/react/primitives/buttons/button";
import { Highlight } from "@animate-ui/react/primitives/effects/highlight";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlert, Info } from "lucide-react";

const buttonVariants = cva("actionButton", {
  variants: {
    variant: {
      default: "primary",
      outline: "secondary",
      destructive: "primary destructive",
      ghost: "bare",
      icon: "ic",
    },
    size: { default: "", compact: "compact" },
  },
  defaultVariants: { variant: "default", size: "default" },
});
export function Button({
  className,
  variant = "default",
  size = "default",
  type = "button",
  ...props
}: ButtonProps & VariantProps<typeof buttonVariants>) {
  return (
    <Press
      type={type}
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, className })}
      tapScale={props.disabled ? 1 : variant === "icon" ? 0.94 : 0.976}
      transition={{ type: "spring", stiffness: 660, damping: 38, mass: 0.65 }}
      {...props}
    />
  );
}

export function Segments({
  value,
  children,
  label,
}: {
  value: string;
  children: ReactElement[];
  label: string;
}) {
  return (
    <div className="switch segments" role="group" aria-label={label}>
      <Highlight
        value={value}
        click={false}
        exitDelay={0}
        className="segmentSurface"
        itemsClassName="segmentItem"
        transition={{ type: "spring", stiffness: 570, damping: 40, mass: 0.74 }}
      >
        {children}
      </Highlight>
    </div>
  );
}

type Decision = {
  title: string;
  description: string;
  confirm: string;
  cancel?: string;
  destructive?: boolean;
  proceed: () => void;
};
export const discardDraft = (proceed: () => void): Decision => ({
  title: "Leave this notebook?",
  description:
    "Your unsaved code and results will be discarded. Save a snapshot to keep them.",
  cancel: "Keep editing",
  confirm: "Discard changes",
  destructive: true,
  proceed,
});

// One in-flow decision at a time. No implicit consent on Enter or dismissal.
export function useDecision() {
  const [pending, ask] = useState<Decision>();
  const dismiss = () => ask(undefined);
  return {
    ask,
    dismiss,
    panel: pending ? (
      <DecisionBar decision={pending} dismiss={dismiss} />
    ) : null,
  };
}
const alertVariants = cva("decision", {
  variants: { variant: { default: "", destructive: "risk" } },
});
function DecisionBar({
  decision,
  dismiss,
}: {
  decision: Decision;
  dismiss: () => void;
}) {
  const id = useId(),
    box = useRef<HTMLDivElement>(null);
  const { title, description, cancel, confirm, destructive, proceed } =
    decision;
  const variant = destructive ? "destructive" : "default";
  useLayoutEffect(() => {
    const el = box.current!;
    const trigger = document.activeElement;
    el.querySelector("button")?.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    function outside(event: Event) {
      if (event.target instanceof Node && !el.contains(event.target)) dismiss();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        event.preventDefault();
        dismiss();
      }
    }
    document.addEventListener("keydown", escape, true);
    document.addEventListener("click", outside, true);
    document.addEventListener("input", outside, true);
    return () => {
      document.removeEventListener("keydown", escape, true);
      document.removeEventListener("click", outside, true);
      document.removeEventListener("input", outside, true);
      if (
        el.contains(document.activeElement) &&
        trigger instanceof HTMLElement &&
        trigger.isConnected
      )
        trigger.focus({ preventScroll: true });
    };
  }, [decision]);
  return (
    <div
      data-slot="alert"
      role="group"
      ref={box}
      className={alertVariants({ variant })}
      aria-labelledby={id}
      aria-describedby={id + "-info"}
    >
      {destructive ? <CircleAlert aria-hidden /> : <Info aria-hidden />}
      <div>
        <strong id={id} data-slot="alert-title">
          {title}
        </strong>
        <div data-slot="alert-description" id={id + "-info"}>
          {description}
        </div>
      </div>
      <div className="decisionActions">
        <Button variant="outline" size="compact" onClick={dismiss}>
          {cancel || "Cancel"}
        </Button>
        <Button
          variant={variant}
          size="compact"
          onClick={() => {
            dismiss();
            proceed();
          }}
        >
          {confirm}
        </Button>
      </div>
    </div>
  );
}

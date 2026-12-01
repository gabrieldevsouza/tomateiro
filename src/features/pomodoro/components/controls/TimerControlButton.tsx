import type { MouseEventHandler, ReactNode } from "react";

interface TimerControlButtonProps {
    ariaLabel: string;
    title?: string;
    onClick?: MouseEventHandler<HTMLButtonElement>;
    disabled?: boolean;

    icon: ReactNode;

    bgColor?: string;

    hoverColor?: string;
    activeColor?: string;
    className?: string;
};

function TimerControlButton({
    ariaLabel,
    icon: icon,
    title = ariaLabel,
    onClick,
    disabled = false,
    bgColor = "bg-[#374468]",
    hoverColor = "hover:bg-[#435482]",
    activeColor = "active:bg-[#1D2230]",
    className = "",

}: TimerControlButtonProps) {
    return (
        <button
            type="button"
            className={`
				btn
				btn-ghost

				p-0

				min-h-0
				min-w-0

				${bgColor}
                ${hoverColor}
                ${activeColor}

				border-0
				shadow-none
				bg-none
				text-[#C2C7DA]

				hover:brightness-110
				active:brightness-90
				transition-[background-color,filter]

				outline-none
				focus-visible:outline-2
				focus-visible:outline-solid
				focus-visible:outline-[#C2C7DA]
				focus-visible:outline-offset-4

				rounded-full
				shrink-0
				aspect-square
				h-full w-auto
                ${className}

				flex
			`}
            aria-label={ariaLabel}
            title={title}
            onClick={onClick}
            disabled={disabled}
        >
            {icon}
        </button>
    );
}

export default TimerControlButton;

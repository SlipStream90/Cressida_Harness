// harnessd entry point.
//
// Module layout and boundaries: ARCHITECTURE.md §5 and CLAUDE.md.
// api/ domain/ orchestrator/ effects/ supervisor/ providers/ pybridge/
// workspace/ gate/ hardware/ policy/ budget/ notify/ store/ rl-log/
// Each directory arrives with its own PLAN.md item; nothing is stubbed ahead
// of the slice that needs it.

export const HARNESSD_VERSION = '0.1.0' as const;

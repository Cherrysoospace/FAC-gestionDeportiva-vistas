import { fieldViewBox, resolveFieldLayout, toField } from '@/lib/field-layouts';
import { playerInitials } from '@/lib/board-geometry';
import { Board } from '@/types/sports';
import { FIELD_LINES } from './fields';

// Colores por equipo (local / visitante) con buen contraste sobre el césped
export const SIDE_COLORS = {
    HOME: { fill: '#2563eb', stroke: '#dbeafe' },
    AWAY: { fill: '#dc2626', stroke: '#fee2e2' }
} as const;

// Cancha en SVG según el deporte del partido, con jugadores y pelota (HU-GC-09).
export default function BoardField({ board }: { board: Board }) {
    const layout = resolveFieldLayout(board.sport?.name);
    const Lines = FIELD_LINES[layout.key];
    const placed = board.players.filter((player) => player.location);
    const ball = board.ball.location ? toField(board.ball.location, layout) : null;
    // Tamaños proporcionales a la cancha
    const playerRadius = layout.width * 0.021;
    const ballRadius = playerRadius * 0.5;
    const stripeWidth = layout.width / 10;
    const sportLabel = board.sport?.name ? ` (${board.sport.name})` : '';

    return (
        <svg viewBox={fieldViewBox(layout)} className="w-full border-round" style={{ background: layout.surface, maxHeight: '70vh' }} role="img" aria-label={`Pizarra${sportLabel}: ${board.homeTeam.name} contra ${board.awayTeam.name}`}>
            {layout.stripes && Array.from({ length: 10 }, (_, index) => <rect key={index} x={index * stripeWidth} y={0} width={stripeWidth} height={layout.height} fill={layout.stripes![index % 2]} />)}

            {layout.stripes === undefined && <rect x={0} y={0} width={layout.width} height={layout.height} fill={layout.surface} />}
            <Lines layout={layout} />

            {/* Jugadores: se desplazan con transición entre actualizaciones */}
            {placed.map((player) => {
                const { cx, cy } = toField(player.location!, layout);
                const colors = SIDE_COLORS[player.team.side];
                return (
                    <g key={player.id} style={{ transform: `translate(${cx}px, ${cy}px)`, transition: 'transform 1.2s linear' }}>
                        <title>{`${player.fullName} (${player.position}) · ${player.team.name}`}</title>
                        <circle r={playerRadius} fill={colors.fill} stroke={colors.stroke} strokeWidth={playerRadius * 0.18} />
                        <text textAnchor="middle" dominantBaseline="central" fontSize={playerRadius * 0.77} fontWeight={700} fill="#fff">
                            {playerInitials(player.fullName)}
                        </text>
                    </g>
                );
            })}

            {/* Pelota: se dibuja aparte y encima de los jugadores */}
            {ball && (
                <g style={{ transform: `translate(${ball.cx}px, ${ball.cy}px)`, transition: 'transform 1.2s linear' }}>
                    <title>{`Pelota ${board.ball.brand} ${board.ball.model}`}</title>
                    <circle r={ballRadius} fill="#ffffff" stroke="#111827" strokeWidth={ballRadius * 0.27} />
                </g>
            )}
        </svg>
    );
}

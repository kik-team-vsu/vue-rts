// Расчёт граней 3D-изометрического куба для отрисовки пеших юнитов

import { worldToScreen } from './coords'

export type CubeSide = 'front' | 'right' | 'back' | 'left'

export interface CubeFace {
    side: CubeSide
    style: Record<string, string>
}

export interface IsoCubeGeometry {
    walls: CubeFace[]
    topStyle: Record<string, string>
}

// Строит 3D-изометрический куб (4 вертикальные грани + верх) с центром основания в (0, 0)
// и поворотом angle в мировых радианах
export const buildIsoCube = (
    size: number,
    height: number,
    zBottom: number,
    angle: number,
    color: string,
): IsoCubeGeometry => {
    const half = size / 2
    const fx = Math.cos(angle)
    const fy = Math.sin(angle)
    const rx = -fy
    const ry = fx

    // 4 угла основания куба в мировых координатах относительно центра юнита
    const fl = worldToScreen({ x: half * fx - half * rx, y: half * fy - half * ry })
    const fr = worldToScreen({ x: half * fx + half * rx, y: half * fy + half * ry })
    const br = worldToScreen({ x: -half * fx + half * rx, y: -half * fy + half * ry })
    const bl = worldToScreen({ x: -half * fx - half * rx, y: -half * fy - half * ry })

    const edges: {
        side: CubeSide
        from: { x: number; y: number }
        to: { x: number; y: number }
        normal: { x: number; y: number }
    }[] = [
        { side: 'front', from: fl, to: fr, normal: { x: fx, y: fy } },
        { side: 'right', from: fr, to: br, normal: { x: rx, y: ry } },
        { side: 'back', from: br, to: bl, normal: { x: -fx, y: -fy } },
        { side: 'left', from: bl, to: fl, normal: { x: -rx, y: -ry } },
    ]

    const walls: CubeFace[] = []
    for (const edge of edges) {
        // В изометрии грань обращена к камере, если сумма координат её внешней нормали > 0
        if (edge.normal.x + edge.normal.y > 0.01) {
            // Рисуем грань слева направо по экрану (от edge.to к edge.from)
            const dx = edge.from.x - edge.to.x
            const dy = edge.from.y - edge.to.y
            walls.push({
                side: edge.side,
                style: {
                    left: edge.to.x + 'px',
                    top: edge.to.y - zBottom - height + 'px',
                    width: size + 'px',
                    height: height + 'px',
                    backgroundColor: color,
                    transform: `matrix(${dx / size}, ${dy / size}, 0, 1, 0, 0)`,
                },
            })
        }
    }

    const topStyle = {
        left: -half + 'px',
        top: -half - zBottom - height + 'px',
        width: size + 'px',
        height: size + 'px',
        backgroundColor: color,
        transform: `scaleY(0.5) rotate(45deg) rotate(${angle}rad)`,
    }

    return { walls, topStyle }
}
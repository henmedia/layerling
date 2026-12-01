import { describe, expect, it } from "vitest";
import { connectorPlacement, normalizeSplitConnectorOptions, placeDovetailsOnPiece, placeSplitConnectors, placeSplitDovetails, type SplitConnectorOptions } from "@/lib/splitConnectors";

/*
 * The connectors of a split go where they went before their places were worked out faster (a row of the grid at a time,
 * the nearest edge from a grid of cells, a tongue's free stretches by halving): on cut faces with many edges, with
 * holes, with corners on whole numbers - where grid points fall on edges - and far from the origin, for every kind.
 * What is expected here is what the code gave before the change, to the last digit.
 */

type Ring = Array<[number, number]>;

function blob(count: number, radius: number, cx: number, cy: number, rough: number, clockwise = false): Ring {
  const ring: Ring = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    const r = radius * (1 + rough * Math.sin(7 * angle) + rough * 0.2 * Math.sin(53 * angle));
    ring.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  return clockwise ? ring.reverse() : ring;
}

function comb(teeth: number, pitch: number, back: number, tall: number): Ring {
  const ring: Ring = [[0, 0], [teeth * pitch, 0]];
  for (let tooth = teeth - 1; tooth >= 0; tooth -= 1) {
    ring.push([(tooth + 1) * pitch, back + tall], [(tooth + 0.5) * pitch, back + tall], [(tooth + 0.5) * pitch, back], [tooth * pitch, back]);
  }
  return ring;
}

const FACES: Record<string, Ring[][]> = {
  many: [[blob(4000, 60, 0, 0, 0.12), blob(1000, 12, -25, 0, 0.1, true), blob(1000, 12, 25, 0, 0.1, true)]],
  comb: [[comb(12, 8, 14, 30)]],
  frame: [[[[-30, -20], [30, -20], [30, 20], [-30, 20]], [[-10, -6], [-10, 6], [10, 6], [10, -6]]]],
  far: [[blob(240, 40, 10000, -7000, 0.1), blob(64, 8, 10010, -7000, 0, true)], [blob(90, 14, 10120, -7000, 0.2)]],
};

const options = (value: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions(value);

const ASKED: Array<[string, (pieces: Ring[][]) => unknown]> = [
  ["dowels", (pieces) => placeSplitConnectors(pieces, connectorPlacement(options({ kind: "dowels" })))],
  ["six plugs", (pieces) => placeSplitConnectors(pieces, connectorPlacement(options({ kind: "plugs", count: 6, diameter: 3 })))],
  ["filament", (pieces) => placeSplitConnectors(pieces, connectorPlacement(options({ kind: "dowels", dowelFilament: true, count: 9 })))],
  ["magnets", (pieces) => placeSplitConnectors(pieces, connectorPlacement(options({ kind: "magnets", magnetDiameter: 8 })))],
  ["dovetail", (pieces) => placeSplitDovetails(pieces, options({ kind: "dovetail" }), null)],
  ["dovetail upright, too large", (pieces) => placeSplitDovetails(pieces, options({ kind: "dovetail", dovetailWidth: 30, dovetailDepth: 15, dovetailAngle: 30 }), 20)],
  ["three tongues at 35 degrees", (pieces) => placeDovetailsOnPiece(pieces[0], options({ kind: "dovetail", count: 3, dovetailWidth: 4, dovetailDepth: 2 }), 35)],
];

const EXPECTED: Record<string, Record<string, string>> = {
  many: {
    "dowels": '{"points":[[21.963,-30.451],[-27.154,-26.632],[28.299,25.837],[-26.015,27.523]],"faces":1,"tooSmall":0}',
    "six plugs": '{"points":[[-3.575,-33.349],[33.217,-27.674],[-42.295,-17.072],[46.305,11.741],[-26.864,30.034],[13.422,32.886]],"faces":1,"tooSmall":0}',
    "filament": '{"points":[[0,-47.557],[-35.971,-28.442],[36.018,-28.435],[0.041,-17.014],[-45.933,11.642],[45.871,11.722],[-0.004,15.083],[-20.585,41.674],[19.945,41.815]],"faces":1,"tooSmall":0}',
    "magnets": '{"points":[[0.352,-28.732],[-0.325,26.673]],"faces":1,"tooSmall":0}',
    "dovetail": '{"angle":90,"tongues":[{"angle":90,"offset":-24.388,"segments":[[-45.763,-13.323],[12.366,59.959]],"hold":[12.366,55.831]},{"angle":90,"offset":24.388,"segments":[[-45.763,-13.323],[12.366,59.959]],"hold":[12.366,55.831]}],"faces":1,"tooSmall":0,"dovetailWidth":6,"dovetailDepth":4,"turned":false,"upright":false}',
    "dovetail upright, too large": '{"angle":20,"tongues":[{"angle":20,"offset":-1.029,"segments":[[-51.283,-36.299],[-10.149,10.685],[36.835,47.015]],"hold":[-10.149,10.685]}],"faces":1,"tooSmall":0,"dovetailWidth":30,"dovetailDepth":15,"turned":false,"upright":true}',
    "three tongues at 35 degrees": '[{"angle":35,"offset":-34.719,"segments":[[-44.024,37.458]],"hold":[-43.437,32.845]},{"angle":35,"offset":-0.419,"segments":[[-65.267,-19.033],[-16.285,19.005],[25.04,52.938]],"hold":[-63.002,-29.371]},{"angle":35,"offset":35.174,"segments":[[-48.167,55.699]],"hold":[-47.69,31.989]}]',
  },
  comb: {
    "dowels": '{"points":[[22.957,7.887],[70.539,7.887]],"faces":1,"tooSmall":0}',
    "six plugs": '{"points":[[73.878,7.887],[16.764,8.897],[49.352,8.962],[25.461,9.547],[58.017,9.547],[82.226,9.547]],"faces":1,"tooSmall":0}',
    "filament": '{"points":[[12.991,8.624],[38.008,8.738],[84.791,8.967],[61.7,9.147],[22.122,31.132],[6.261,31.962],[69.704,31.962],[86.4,31.962],[46.25,32.503]],"faces":1,"tooSmall":0}',
    "magnets": '{"points":[],"faces":1,"tooSmall":1}',
    "dovetail": '{"angle":1.05,"tongues":[{"angle":1.05,"offset":14.081,"segments":[[4.333,8.255],[12.335,16.254],[20.336,24.253],[28.337,32.251],[36.339,40.25],[44.34,48.248],[52.341,56.247],[60.343,64.246],[68.344,72.244],[76.345,80.243],[84.347,88.242],[92.348,96.2]],"hold":[4.41,8.255]}],"faces":1,"tooSmall":0,"dovetailWidth":6,"dovetailDepth":4,"turned":false,"upright":false}',
    "dovetail upright, too large": '{"angle":20,"tongues":[{"angle":20,"offset":-0.063,"segments":[[6.673,34.858],[39.149,42.376]],"hold":[14.091,27.341]}],"faces":1,"tooSmall":0,"dovetailWidth":3,"dovetailDepth":1.5,"turned":false,"upright":true}',
    "three tongues at 35 degrees": '[{"angle":35,"offset":-33.178,"segments":[[51.005,68.17]],"hold":[55.575,63.6]},{"angle":35,"offset":-13.095,"segments":[[22.323,40.796]],"hold":[26.893,34.917]},{"angle":35,"offset":3.663,"segments":[[4.341,15.555]],"hold":[6.581,10.985]}]',
  },
  frame: {
    "dowels": '{"points":[[-16.421,-0.312],[16.277,0]],"faces":1,"tooSmall":0}',
    "six plugs": '{"points":[[0.043,-13.403],[-20.042,-9.852],[20.071,-9.842],[-20.071,9.842],[20.042,9.852],[-0.043,13.403]],"faces":1,"tooSmall":0}',
    "filament": '{"points":[[19.397,-14.536],[-1.303,-13.43],[-20.203,-10.015],[25.168,-1.867],[13.88,-1.548],[-23.688,9.266],[-10.674,11.436],[21.825,13.014],[5.264,13.336]],"faces":1,"tooSmall":0}',
    "magnets": '{"points":[[-20.211,-0.312],[20.211,-0.312]],"faces":1,"tooSmall":0}',
    "dovetail": '{"angle":0,"tongues":[{"angle":0,"offset":0,"segments":[[-30,-10],[10,30]],"hold":[-30,-10]}],"faces":1,"tooSmall":0,"dovetailWidth":6,"dovetailDepth":4,"turned":false,"upright":false}',
    "dovetail upright, too large": '{"angle":20,"tongues":[{"angle":20,"offset":3.995,"segments":[[-27.027,-11.449]],"hold":[-23.668,-11.449]}],"faces":1,"tooSmall":0,"dovetailWidth":12,"dovetailDepth":6,"turned":false,"upright":true}',
    "three tongues at 35 degrees": '[{"angle":35,"offset":-15.198,"segments":[[-9.543,24.206]],"hold":[5.582,21.965]},{"angle":35,"offset":0,"segments":[[-31.247,-11.633],[11.633,31.247]],"hold":[11.633,26.677]},{"angle":35,"offset":15.198,"segments":[[-24.206,9.543]],"hold":[-21.965,-5.582]}]',
  },
  far: {
    "dowels": '{"points":[[10013.286,-7013.877],[9988.35,-6988.669],[10120,-6999.982]],"faces":2,"tooSmall":0}',
    "six plugs": '{"points":[[9988.763,-7023.147],[10017.418,-7020.444],[9975.498,-6998.979],[10029.115,-6994.785],[10011.031,-6976.83],[9986.919,-6976.063],[10125.905,-7005.775],[10113.552,-7005.542],[10125.483,-6996.154],[10115.782,-6994.062]],"faces":2,"tooSmall":0}',
    "filament": '{"points":[[10000.205,-7030.892],[9975.615,-7019.224],[10022.652,-7018.15],[9995.071,-7010.014],[9971.298,-6993.563],[10028.719,-6993.234],[9996.781,-6988.664],[10013.322,-6972.713],[9986.147,-6971.491],[10119.987,-7010.376],[10128.806,-7007.073],[10111.538,-7006.755],[10123.635,-7000.772],[10116.824,-6999.289],[10108.914,-6997.493],[10131.064,-6997.459],[10124.479,-6990.622],[10115.285,-6990.226]],"faces":2,"tooSmall":0}',
    "magnets": '{"points":[[10014.393,-7017.209],[9988.35,-6988.669],[10120,-6999.982]],"faces":2,"tooSmall":0}',
    "dovetail": '{"angle":0,"tongues":[{"angle":0,"offset":-7017.506,"segments":[[9965.142,10034.858]],"hold":[9965.811,10034.189]},{"angle":0,"offset":-6983.728,"segments":[[9969.6,10030.4]],"hold":[9972.683,10027.317]},{"angle":0,"offset":-6999.619,"segments":[[10109.462,10130.538]],"hold":[10111.663,10128.337]}],"faces":2,"tooSmall":0,"dovetailWidth":6,"dovetailDepth":4,"turned":false,"upright":false}',
    "dovetail upright, too large": '{"angle":20,"tongues":[{"angle":20,"offset":-9997.76,"segments":[[6967.556,7004.19],[7020.175,7041.205]],"hold":[6967.718,7004.19]},{"angle":20,"offset":-10039.002,"segments":[[7104.617,7125.416]],"hold":[7110.409,7118.856]}],"faces":2,"tooSmall":0,"dovetailWidth":7.5,"dovetailDepth":3.8,"turned":false,"upright":true}',
    "three tongues at 35 degrees": '[{"angle":35,"offset":-11492.422,"segments":[[4146.938,4202.13]],"hold":[4147.36,4198.924]},{"angle":35,"offset":-11468.909,"segments":[[4134.754,4177.828],[4191.526,4211.606]],"hold":[4136.336,4176.732]},{"angle":35,"offset":-11446.942,"segments":[[4144.394,4209]],"hold":[4144.681,4198.168]}]',
  },
};

describe("the places of a split's connectors, worked out faster", () => {
  for (const [face, pieces] of Object.entries(FACES)) {
    for (const [asked, place] of ASKED) {
      it(`${face}: ${asked}`, () => {
        expect(JSON.stringify(place(pieces))).toBe(EXPECTED[face][asked]);
      });
    }
  }
});

// Ifc/Classes.ts - what each thing of a project of Voice Building Modeling is in IFC: its class, what
// it is among those of its class, and where each of its properties goes
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { windAngle, type Location } from '../Language/Location'
import type { FurnitureShape, ObjectKind, Property, StreetShape } from '../Language/Model'

/** A class of IFC, and which one of its class an object is (its `PredefinedType`). */
export interface IfcClass {
    name: string
    /** A word of the class, or one of Ordito, which goes with USERDEFINED. */
    predefined?: string
    isOwn?: boolean
}

/** The class of each kind of object, as Language/README.md gives them. */
export const classes: Record<ObjectKind, IfcClass> = {
    glazing: { name: 'IfcCurtainWall', predefined: 'NOTDEFINED' },
    slab: { name: 'IfcSlab', predefined: 'NOTDEFINED' },
    slope: { name: 'IfcSlab', predefined: 'ROOF' },
    parapet: { name: 'IfcRailing', predefined: 'GUARDRAIL' },
    column: { name: 'IfcColumn', predefined: 'COLUMN' },
    beam: { name: 'IfcBeam', predefined: 'BEAM' },
    stair: { name: 'IfcStair', predefined: 'STRAIGHT_RUN_STAIR' },
    furniture: { name: 'IfcFurniture', predefined: 'NOTDEFINED' },
    mass: { name: 'IfcBuildingElementProxy', predefined: 'NOTDEFINED' },
    footing: { name: 'IfcFooting', predefined: 'STRIP_FOOTING' },
    plate: { name: 'IfcMember', predefined: 'PLATE' },
    flashing: { name: 'IfcCovering', predefined: 'FLASHING', isOwn: true },
    anchor: { name: 'IfcMechanicalFastener', predefined: 'ANCHORBOLT' },
    pipe: { name: 'IfcPipeSegment', predefined: 'RIGIDSEGMENT' },
    duct: { name: 'IfcDuctSegment', predefined: 'RIGIDSEGMENT' },
    cable: { name: 'IfcCableSegment', predefined: 'CABLESEGMENT' },
    device: { name: 'IfcDistributionElement' },
    curb: { name: 'IfcBuildingElementProxy', predefined: 'KERB', isOwn: true },
    marking: { name: 'IfcBuildingElementProxy', predefined: 'MARKING', isOwn: true },
    terrain: { name: 'IfcGeographicElement', predefined: 'TERRAIN' },
    water: { name: 'IfcGeographicElement', predefined: 'WATER', isOwn: true },
    waterfall: { name: 'IfcGeographicElement', predefined: 'WATERFALL', isOwn: true },
    rock: { name: 'IfcGeographicElement', predefined: 'ROCK', isOwn: true },
    tree: { name: 'IfcGeographicElement', predefined: 'TREE', isOwn: true },
    woods: { name: 'IfcGeographicElement', predefined: 'WOODS', isOwn: true },
}

/** What a piece of furniture is, by its shape; the others have no word in IFC. */
export const furniture: Partial<Record<FurnitureShape, string>> = {
    table: 'TABLE',
    desk: 'DESK',
    chair: 'CHAIR',
    stool: 'CHAIR',
    armchair: 'CHAIR',
    bench: 'SOFA',
    bed: 'BED',
    shelf: 'SHELF',
}

/** What the things of a street are, by their shape: IFC4 has a class for some of them. */
export const street: Record<StreetShape, IfcClass> = {
    streetLight: { name: 'IfcLightFixture', predefined: 'POINTSOURCE' },
    hydrant: { name: 'IfcFireSuppressionTerminal', predefined: 'FIREHYDRANT' },
    manhole: { name: 'IfcDistributionChamberElement', predefined: 'MANHOLE' },
    catchBasin: { name: 'IfcDistributionChamberElement', predefined: 'SUMP' },
    utilityPole: { name: 'IfcBuildingElementProxy', predefined: 'UTILITYPOLE', isOwn: true },
    sign: { name: 'IfcBuildingElementProxy', predefined: 'SIGN', isOwn: true },
    stopSign: { name: 'IfcBuildingElementProxy', predefined: 'SIGN', isOwn: true },
    reservedSign: { name: 'IfcBuildingElementProxy', predefined: 'SIGN', isOwn: true },
    noParkingSign: { name: 'IfcBuildingElementProxy', predefined: 'SIGN', isOwn: true },
    treeGrate: { name: 'IfcBuildingElementProxy', predefined: 'TREEGRATE', isOwn: true },
    parkBench: { name: 'IfcFurniture', predefined: 'NOTDEFINED' },
    bikeRack: { name: 'IfcFurniture', predefined: 'NOTDEFINED' },
}

/** The classes a line may ask for with `IFC class`: those written with the attributes of any
 * element, and the bars and the cables of concrete. */
const askable = new Set([
    'IfcBeam',
    'IfcBuildingElementProxy',
    'IfcColumn',
    'IfcCovering',
    'IfcCurtainWall',
    'IfcFooting',
    'IfcFurniture',
    'IfcGeographicElement',
    'IfcMember',
    'IfcPlate',
    'IfcRailing',
    'IfcRamp',
    'IfcRoof',
    'IfcShadingDevice',
    'IfcSlab',
    'IfcStair',
    'IfcWall',
    'IfcReinforcingBar',
    'IfcTendon',
    'IfcAirTerminal',
    'IfcAirToAirHeatRecovery',
    'IfcAlarm',
    'IfcBoiler',
    'IfcCableCarrierSegment',
    'IfcCableSegment',
    'IfcCommunicationsAppliance',
    'IfcDistributionChamberElement',
    'IfcDuctSegment',
    'IfcElectricAppliance',
    'IfcElectricDistributionBoard',
    'IfcFan',
    'IfcFireSuppressionTerminal',
    'IfcFlowMeter',
    'IfcInterceptor',
    'IfcJunctionBox',
    'IfcLamp',
    'IfcLightFixture',
    'IfcOutlet',
    'IfcPipeSegment',
    'IfcProtectiveDevice',
    'IfcPump',
    'IfcSanitaryTerminal',
    'IfcSensor',
    'IfcSolarDevice',
    'IfcSpaceHeater',
    'IfcSwitchingDevice',
    'IfcTank',
    'IfcTransformer',
    'IfcUnitaryControlElement',
    'IfcUnitaryEquipment',
    'IfcValve',
    'IfcWasteTerminal',
])

/**
 * Whether a line may ask for a class.
 *
 * @param name - The class, as it is written.
 * @param isOpening - Whether the line is that of a door or a window, which stay one or the other.
 */
export function isAskable(name: string, isOpening: boolean): boolean {
    return isOpening ? name === 'IfcDoor' || name === 'IfcWindow' : askable.has(name)
}

/** The properties of the language in IFC: their name, and the type of their value. */
const properties = [
    { words: /^(extérieure?|exterior)$/, name: 'IsExternal', type: 'IfcBoolean', value: true },
    { words: /^(intérieure?|interior)$/, name: 'IsExternal', type: 'IfcBoolean', value: false },
    { words: /^(porteur|porteuse|load-bearing)$/, name: 'LoadBearing', type: 'IfcBoolean', value: true },
    { words: /^(résistance au feu|fire rating)$/, name: 'FireRating', type: 'IfcLabel' },
    {
        words: /^(transmission thermique|thermal transmittance)$/,
        name: 'ThermalTransmittance',
        type: 'IfcThermalTransmittanceMeasure',
    },
] as const

/** The properties a standard set has, by the class it is for. */
const all = ['IsExternal', 'LoadBearing', 'FireRating', 'ThermalTransmittance']
const envelope = ['IsExternal', 'FireRating', 'ThermalTransmittance']
const standardSets: Record<string, string[]> = {
    IfcWall: all,
    IfcSlab: all,
    IfcColumn: all,
    IfcBeam: all,
    IfcMember: all,
    IfcPlate: all,
    IfcBuildingElementProxy: all,
    IfcRoof: envelope,
    IfcDoor: envelope,
    IfcWindow: envelope,
    IfcCurtainWall: envelope,
    IfcCovering: envelope,
    IfcStair: ['IsExternal', 'FireRating'],
    IfcRailing: ['IsExternal'],
}

/** A property as IFC keeps it. */
export interface IfcProperty {
    name: string
    type: string
    value: string | number | boolean
}

/**
 * Parts the properties of a line into the sets of IFC: the standard one of a class
 * (`Pset_WallCommon`), and one named `Ordito` for those it does not have.
 *
 * @param className - The class of the object.
 * @param written - Its properties, as they are written.
 */
export function propertySets(className: string, written: Property[]): Map<string, IfcProperty[]> {
    const sets = new Map<string, IfcProperty[]>()
    for (const { name, value } of written) {
        const known = properties.find(({ words }) => words.test(name))
        if (!known) {
            continue
        }
        const text = value ?? ''
        const property: IfcProperty = {
            name: known.name,
            type: known.type,
            value: 'value' in known ? known.value : known.type === 'IfcLabel' ? text : parseFloat(text),
        }
        const isStandard = standardSets[className]?.includes(known.name) ?? false
        const set = isStandard ? `Pset_${className.slice(3)}Common` : 'Ordito'
        // A property said twice keeps its last value: a set names each once.
        const others = (sets.get(set) ?? []).filter((other) => other.name !== property.name)
        sets.set(set, [...others, property])
    }
    return sets
}

/**
 * The climate of a project as the sets of properties of IFC: the standard one of the building
 * (`Pset_OutsideDesignCriteria`), and one named `Ordito` for its site, for what IFC has no name for.
 * Temperatures are in kelvins, pressures in pascals, speeds in metres a second and lengths in millimetres.
 *
 * @param location - Where the project is.
 */
export function climateSets({ setting, climate, design }: Location): { building: IfcProperty[]; site: IfcProperty[] } {
    const property = (name: string, type: string, value: string | number | undefined): IfcProperty[] =>
        value === undefined ? [] : [{ name, type, value }]
    const degrees = (name: string, value: number | undefined): IfcProperty[] =>
        property(name, 'IfcThermodynamicTemperatureMeasure', value === undefined ? undefined : value + 273.15)
    const pressure = (name: string, value: number | undefined): IfcProperty[] =>
        property(name, 'IfcPressureMeasure', value === undefined ? undefined : value * 1000)
    const wind = climate?.wind
    return {
        building: [
            ...degrees('HeatingDryBulb', design?.heating),
            ...degrees('CoolingDryBulb', design?.cooling),
            ...degrees('CoolingWetBulb', design?.wetBulb),
            ...property('WeatherDataStation', 'IfcText', climate?.source),
            ...property(
                'PrevailingWindDirection',
                'IfcPlaneAngleMeasure',
                wind?.from && (windAngle(wind.from) * Math.PI) / 180,
            ),
            ...property('PrevailingWindVelocity', 'IfcLinearVelocityMeasure', wind && wind.speed / 3.6),
        ],
        site: [
            ...property('Setting', 'IfcLabel', setting),
            ...degrees('MeanTemperature', climate?.mean),
            ...(climate?.months ?? []).flatMap(({ month, temperature }) =>
                degrees(`MeanTemperature${String(month).padStart(2, '0')}`, temperature),
            ),
            ...property('AnnualPrecipitation', 'IfcLengthMeasure', climate?.precipitation),
            ...property('AnnualSnowfall', 'IfcLengthMeasure', climate?.snow && climate.snow * 10),
            ...property('DesignDataSource', 'IfcText', design?.source),
            ...property('HeatingDegreeDays', 'IfcReal', design?.degreeDays),
            ...pressure('GroundSnowLoad', design?.snow),
            ...pressure('SnowLoadRain', design?.rain),
            ...pressure('WindPressure', design?.wind),
        ],
    }
}

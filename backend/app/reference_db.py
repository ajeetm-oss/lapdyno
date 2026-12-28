from typing import Dict, List, Optional
from .models import ChassisProfile, NasaClassRule

VEHICLE_CATEGORY_SPECS: Dict[str, Dict[str, object]] = {
    "mid_engine_compact": {
        "label": "Lightweight Mid-Engine / Compact Sports",
        "cda_ref_m2": 0.650,
        "frontal_area_m2": 1.78,
        "drivetrain_loss_pct": 13.0,
        "fuel_tank_lbs": 70.0,
        "default_class": "ST4",
        "default_mod_factor": 0.0,
    },
    "sports_coupe": {
        "label": "Sports Coupe / GT",
        "cda_ref_m2": 0.735,
        "frontal_area_m2": 2.06,
        "drivetrain_loss_pct": 14.0,
        "fuel_tank_lbs": 100.0,
        "default_class": "ST3",
        "default_mod_factor": 0.0,
    },
    "sedan_hatch": {
        "label": "Sport Sedan / Hot Hatch",
        "cda_ref_m2": 0.765,
        "frontal_area_m2": 2.18,
        "drivetrain_loss_pct": 14.5,
        "fuel_tank_lbs": 90.0,
        "default_class": "ST4",
        "default_mod_factor": 0.2,
    },
    "open_top_roadster": {
        "label": "Open-Top Roadster / Convertible",
        "cda_ref_m2": 0.740,
        "frontal_area_m2": 1.82,
        "drivetrain_loss_pct": 13.5,
        "fuel_tank_lbs": 75.0,
        "default_class": "ST5",
        "default_mod_factor": 0.3,
    },
    "prototype_open_wheel": {
        "label": "Track Prototype / Radical / Open-Wheel",
        "cda_ref_m2": 0.820,
        "frontal_area_m2": 1.55,
        "drivetrain_loss_pct": 11.5,
        "fuel_tank_lbs": 65.0,
        "default_class": "ST1",
        "default_mod_factor": -0.6,
    },
}

NASA_2026_CLASSES: Dict[str, NasaClassRule] = {
    "ST1": NasaClassRule(
        id="ST1",
        label="ST1 / TT1",
        st_class="ST1",
        tt_class="TT1",
        min_wt_hp=5.50,
        pass_with_rounding=5.495,
        description="2026 NASA Super Touring 1 / Time Trial 1 (>= 5.50 : 1 Adjusted Wt/HP)",
    ),
    "ST2": NasaClassRule(
        id="ST2",
        label="ST2 / TT2",
        st_class="ST2",
        tt_class="TT2",
        min_wt_hp=8.00,
        pass_with_rounding=7.995,
        description="2026 NASA Super Touring 2 / Time Trial 2 (>= 8.00 : 1 Adjusted Wt/HP)",
    ),
    "ST3": NasaClassRule(
        id="ST3",
        label="ST3 / TT3",
        st_class="ST3",
        tt_class="TT3",
        min_wt_hp=10.00,
        pass_with_rounding=9.995,
        description="2026 NASA Super Touring 3 / Time Trial 3 (>= 10.00 : 1 Adjusted Wt/HP)",
    ),
    "ST4": NasaClassRule(
        id="ST4",
        label="ST4 / TT4",
        st_class="ST4",
        tt_class="TT4",
        min_wt_hp=12.00,
        pass_with_rounding=11.995,
        description="2026 NASA Super Touring 4 / Time Trial 4 (>= 12.00 : 1 Adjusted Wt/HP; >= 11.995 passes)",
    ),
    "ST5": NasaClassRule(
        id="ST5",
        label="ST5 / TT5",
        st_class="ST5",
        tt_class="TT5",
        min_wt_hp=14.50,
        pass_with_rounding=14.495,
        description="2026 NASA Super Touring 5 / Time Trial 5 (>= 14.50 : 1 Adjusted Wt/HP)",
    ),
    "ST6": NasaClassRule(
        id="ST6",
        label="ST6 / TT6",
        st_class="ST6",
        tt_class="TT6",
        min_wt_hp=19.00,
        pass_with_rounding=18.995,
        description="2026 NASA Super Touring 6 / Time Trial 6 (>= 19.00 : 1 Adjusted Wt/HP)",
    ),
}

CHASSIS_DB: Dict[str, ChassisProfile] = {
    "bmw_e36_e46_m3": ChassisProfile(
        id="bmw_e36_e46_m3",
        car_number="036",
        name="#036 BMW E36/E46 M3 (Aero Trim)",
        make_model="BMW E36/E46 M3 (S52/S54)",
        default_class="ST4",
        default_weight_lbs=3095.0,
        default_mod_factor=-0.4,
        cda_ref_m2=1.180,
        ref_mass_kg=1403.9,
        drivetrain_loss_pct=14.0,
        fuel_tank_lbs=95.0,
        declared_gear_ratios={
            "1": 4.26,
            "2": 2.49,
            "3": 1.69,
            "4": 1.25,
            "5": 1.00,
        },
    ),
    "bmw_spec_e46": ChassisProfile(
        id="bmw_spec_e46",
        car_number="046",
        name="#046 BMW Spec E46 (330Ci/i — No-Aero Spec)",
        make_model="BMW E46 330i/Ci (M54B30 Spec)",
        default_class="ST5",
        default_weight_lbs=2850.0,
        default_mod_factor=0.4,
        cda_ref_m2=0.720,
        ref_mass_kg=1292.7,
        drivetrain_loss_pct=14.0,
        fuel_tank_lbs=102.0,
        declared_gear_ratios={
            "1": 4.21,
            "2": 2.49,
            "3": 1.66,
            "4": 1.24,
            "5": 1.00,
        },
        default_tire_compound="hoosier_rces",
        default_cda_bound_pct=0.08,
    ),
    "chevy_c5_z06": ChassisProfile(
        id="chevy_c5_z06",
        car_number="077",
        name="#077 Chevrolet Corvette C5 Z06",
        make_model="Chevrolet Corvette C5 Z06 (LS6)",
        default_class="ST2",
        default_weight_lbs=3180.0,
        default_mod_factor=-0.3,
        cda_ref_m2=0.720,
        ref_mass_kg=1420.0,
        drivetrain_loss_pct=15.0,
        fuel_tank_lbs=108.0,
        declared_gear_ratios={
            "1": 2.97,
            "2": 2.07,
            "3": 1.43,
            "4": 1.00,
            "5": 0.84,
        },
    ),
    "porsche_981_cayman": ChassisProfile(
        id="porsche_981_cayman",
        car_number="014",
        name="#014 Porsche 981 Cayman S Clubsport",
        make_model="Porsche Cayman S 3.4L",
        default_class="ST3",
        default_weight_lbs=3090.0,
        default_mod_factor=0.0,
        cda_ref_m2=0.740,
        ref_mass_kg=1390.0,
        drivetrain_loss_pct=13.5,
        fuel_tank_lbs=98.0,
        declared_gear_ratios={
            "1": 3.31,
            "2": 1.95,
            "3": 1.41,
            "4": 1.13,
            "5": 0.95,
        },
    ),
    "honda_s2000_cr": ChassisProfile(
        id="honda_s2000_cr",
        car_number="088",
        name="#088 Honda S2000 CR (ST4 Aero)",
        make_model="Honda S2000 AP2 (F22C)",
        default_class="ST4",
        default_weight_lbs=2780.0,
        default_mod_factor=-0.4,
        cda_ref_m2=0.940,
        ref_mass_kg=1260.0,
        drivetrain_loss_pct=13.5,
        fuel_tank_lbs=79.0,
        declared_gear_ratios={
            "1": 3.13,
            "2": 2.05,
            "3": 1.48,
            "4": 1.16,
            "5": 0.94,
        },
    ),
    "mazda_nd_mx5_cup": ChassisProfile(
        id="mazda_nd_mx5_cup",
        car_number="055",
        name="#055 Mazda MX-5 Global Cup",
        make_model="Mazda MX-5 ND2 (2.0L SkyActiv)",
        default_class="ST5",
        default_weight_lbs=2425.0,
        default_mod_factor=0.3,
        cda_ref_m2=0.730,
        ref_mass_kg=1100.0,
        drivetrain_loss_pct=13.0,
        fuel_tank_lbs=71.0,
        declared_gear_ratios={
            "1": 5.09,
            "2": 2.99,
            "3": 2.04,
            "4": 1.59,
            "5": 1.29,
        },
    ),
    "toyota_gr86": ChassisProfile(
        id="toyota_gr86",
        car_number="019",
        name="#019 Toyota GR86 / Subaru BRZ",
        make_model="Toyota GR86 (FA24)",
        default_class="ST5",
        default_weight_lbs=2860.0,
        default_mod_factor=0.2,
        cda_ref_m2=0.710,
        ref_mass_kg=1295.0,
        drivetrain_loss_pct=14.0,
        fuel_tank_lbs=79.0,
        declared_gear_ratios={
            "1": 3.63,
            "2": 2.19,
            "3": 1.54,
            "4": 1.21,
            "5": 1.00,
        },
    ),
    "mazda_nb_miata": ChassisProfile(
        id="mazda_nb_miata",
        car_number="009",
        name="#009 Mazda Miata NB2 (ST6 / TT6)",
        make_model="Mazda MX-5 NB2 (1.8L VVT)",
        default_class="ST6",
        default_weight_lbs=2360.0,
        default_mod_factor=0.5,
        cda_ref_m2=0.690,
        ref_mass_kg=1070.0,
        drivetrain_loss_pct=13.0,
        fuel_tank_lbs=76.0,
        declared_gear_ratios={
            "1": 3.14,
            "2": 1.89,
            "3": 1.33,
            "4": 1.00,
            "5": 0.81,
        },
    ),
    "other": ChassisProfile(
        id="other",
        car_number="OTH",
        name="Other / Unlisted Car (Lookup or Photo)",
        make_model="Unlisted Vehicle",
        default_class="ST4",
        default_weight_lbs=2850.0,
        default_mod_factor=0.0,
        cda_ref_m2=0.735,
        ref_mass_kg=1292.7,
        drivetrain_loss_pct=14.0,
        fuel_tank_lbs=90.0,
        declared_gear_ratios={},
        default_cda_bound_pct=0.18,
    ),
}


def resolve_chassis_profile(
    chassis_id: str,
    custom_make_model: Optional[str] = None,
    custom_vehicle_category: Optional[str] = None,
    custom_drivetrain_loss_pct: Optional[float] = None,
    custom_fuel_tank_lbs: Optional[float] = None,
) -> ChassisProfile:
    base = CHASSIS_DB.get(chassis_id, CHASSIS_DB["bmw_e36_e46_m3"])
    if base.id != "other":
        return base

    cat_spec = VEHICLE_CATEGORY_SPECS.get(custom_vehicle_category or "")
    cleaned_model = (custom_make_model or "").strip()[:120]

    cda_ref = float(cat_spec["cda_ref_m2"]) if cat_spec else base.cda_ref_m2
    if (
        custom_drivetrain_loss_pct is not None
        and 5.0 <= float(custom_drivetrain_loss_pct) <= 35.0
    ):
        dt_loss = round(float(custom_drivetrain_loss_pct), 1)
    else:
        dt_loss = float(cat_spec["drivetrain_loss_pct"]) if cat_spec else base.drivetrain_loss_pct

    if (
        custom_fuel_tank_lbs is not None
        and 25.0 <= float(custom_fuel_tank_lbs) <= 220.0
    ):
        fuel_lbs = round(float(custom_fuel_tank_lbs), 1)
    else:
        fuel_lbs = float(cat_spec["fuel_tank_lbs"]) if cat_spec else base.fuel_tank_lbs

    def_cls = str(cat_spec["default_class"]) if cat_spec else base.default_class
    def_mod = float(cat_spec["default_mod_factor"]) if cat_spec else base.default_mod_factor

    return ChassisProfile(
        id="other",
        car_number="OTH",
        name=cleaned_model if cleaned_model else "Other (Unlisted Vehicle)",
        make_model=cleaned_model if cleaned_model else "Unlisted Vehicle",
        default_class=def_cls,
        default_weight_lbs=base.default_weight_lbs,
        default_mod_factor=def_mod,
        cda_ref_m2=cda_ref,
        ref_mass_kg=base.ref_mass_kg,
        drivetrain_loss_pct=dt_loss,
        fuel_tank_lbs=fuel_lbs,
        declared_gear_ratios={},
        default_cda_bound_pct=0.18,
    )


def get_chassis_list() -> List[ChassisProfile]:
    return list(CHASSIS_DB.values())


def get_rules_list() -> List[NasaClassRule]:
    return list(NASA_2026_CLASSES.values())

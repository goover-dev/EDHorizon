/// Elite Dangerous exploration & exobiology payout estimator.
/// Implements the standard Odyssey body value formula (FSS + DSS + First Discovery/Mapped).

pub fn estimate_body_value(
    body_kind: &str,
    sub_type: &str,
    mass_em: f64,
    terraformable: bool,
    was_discovered: bool,
    was_mapped: bool,
    is_mapped: bool,
    efficient_map: bool,
) -> i64 {
    if body_kind == "Star" {
        let k = match sub_type {
            "N" | "H" | "SupermassiveBlackHole" => 22628.0,
            s if s.starts_with("D") => 14057.0,
            _ => 1200.0,
        };
        let mass = mass_em.max(0.05);
        let val = k + (mass * k / 66.25);
        return val.round().max(500.0) as i64;
    }

    if body_kind != "Planet" {
        return 0;
    }

    let (base_k, terra_k) = match sub_type {
        "Earthlike body" => (64831.0, 116295.0),
        "Ammonia world" => (96932.0, 0.0),
        "Water world" => (64831.0, if terraformable { 116295.0 } else { 0.0 }),
        "Metal rich body" => (21790.0, 0.0),
        "High metal content body" => (9654.0, if terraformable { 100677.0 } else { 0.0 }),
        "Sudarsky class II gas giant" => (9654.0, 0.0),
        "Sudarsky class I gas giant" => (1656.0, 0.0),
        "Rocky body" => (300.0, if terraformable { 93328.0 } else { 0.0 }),
        _ => (300.0, if terraformable { 93328.0 } else { 0.0 }),
    };

    let q = 0.56591828_f64;
    let mass = mass_em.max(0.0001);
    let k = base_k + terra_k;

    let mut mult = 1.0_f64;
    if is_mapped {
        mult = if !was_discovered && !was_mapped {
            3.699622554
        } else if !was_mapped {
            8.0956 / 2.6
        } else {
            3.3333333333
        };
        if efficient_map {
            mult *= 1.25;
        }
    }

    let mut value = (k + k * q * mass.powf(0.2)) * mult;

    if is_mapped {
        // Odyssey mapping bonus (+30%, minimum +555 CR)
        value += (value * 0.30).max(555.0);
    }

    if !was_discovered {
        value *= 2.6;
    }

    value.round().max(500.0) as i64
}

pub fn is_high_value_body(sub_type: &str, terraformable: bool) -> bool {
    matches!(
        sub_type,
        "Earthlike body" | "Water world" | "Ammonia world" | "Metal rich body" | "N" | "H"
    ) || terraformable
}

pub fn estimate_exobiology_value(species: &str) -> i64 {
    let s = species.to_lowercase();
    if s.contains("tectonicas") {
        19_010_800
    } else if s.contains("fonticulua") && s.contains("fluctus") {
        20_000_000
    } else if s.contains("clypeus") && s.contains("speculumi") {
        16_202_800
    } else if s.contains("recepta") && s.contains("deltahedronix") {
        16_202_800
    } else if s.contains("stratum") && s.contains("cucumisis") {
        16_202_800
    } else if s.contains("cactoida") && s.contains("vermis") {
        16_202_800
    } else if s.contains("concha") && s.contains("biconcavis") {
        19_010_800
    } else if s.contains("clypeus") {
        8_418_000
    } else if s.contains("recepta") {
        12_934_900
    } else if s.contains("osseus") {
        7_800_000
    } else if s.contains("aleoida") {
        7_252_500
    } else if s.contains("electricae") {
        6_284_600
    } else if s.contains("frutexa") {
        4_500_000
    } else if s.contains("tussock") {
        3_500_000
    } else if s.contains("tubus") {
        5_727_600
    } else if s.contains("fumerola") {
        6_284_600
    } else if s.contains("fungoida") {
        3_330_300
    } else if s.contains("bacterium") {
        1_993_000
    } else if s.contains("stratum") {
        2_637_500
    } else {
        1_500_000
    }
}

pub fn organic_stage_to_count(scan_type: &str) -> i64 {
    match scan_type {
        "Log" => 1,
        "Sample" => 2,
        "Analyse" => 3,
        _ => 1,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_elw_payout_increases_with_dss() {
        let fss = estimate_body_value("Planet", "Earthlike body", 1.0, false, false, false, false, false);
        let dss = estimate_body_value("Planet", "Earthlike body", 1.0, false, false, false, true, true);
        assert!(fss > 500_000, "Expected high ELW FSS payout, got {}", fss);
        assert!(dss > fss * 4, "Expected DSS mapped ELW payout > 4x FSS, got {}", dss);
    }

    #[test]
    fn test_exobiology_values() {
        assert_eq!(estimate_exobiology_value("Stratum Tectonicas"), 19_010_800);
        assert_eq!(organic_stage_to_count("Log"), 1);
        assert_eq!(organic_stage_to_count("Sample"), 2);
        assert_eq!(organic_stage_to_count("Analyse"), 3);
    }
}

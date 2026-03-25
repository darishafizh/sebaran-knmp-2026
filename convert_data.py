import openpyxl
import json

wb = openpyxl.load_workbook(r'DATA POTENSI CALON LOKASI KNMP 2026_1.269 - 25 Maret 2026.xlsx')
ws = wb['Master Potensi 1.269']

records = []
for r in range(2, ws.max_row + 1):
    no = ws.cell(r, 1).value
    klaster = ws.cell(r, 2).value
    provinsi = ws.cell(r, 3).value
    kab_kota = ws.cell(r, 4).value
    kecamatan = ws.cell(r, 5).value
    desa = ws.cell(r, 6).value
    sumber = ws.cell(r, 7).value
    status = ws.cell(r, 8).value
    fungsi = ws.cell(r, 9).value
    lon_raw = ws.cell(r, 10).value
    lat_raw = ws.cell(r, 11).value

    def parse_coord(v):
        if v is None:
            return None
        if isinstance(v, (int, float)):
            return float(v)
        try:
            return float(str(v).replace(' ', '').replace('\u00a0', '').strip())
        except (ValueError, TypeError):
            return None

    rec = {
        "no": no,
        "klaster": str(klaster).strip() if klaster else "",
        "provinsi": str(provinsi).strip() if provinsi else "",
        "kabkota": str(kab_kota).strip() if kab_kota else "",
        "kecamatan": str(kecamatan).strip() if kecamatan else "",
        "desa": str(desa).strip() if desa else "",
        "sumber": str(sumber).strip() if sumber else "",
        "status": str(status).strip() if status else "",
        "fungsi": str(fungsi).strip() if fungsi else "",
        "lon": parse_coord(lon_raw),
        "lat": parse_coord(lat_raw),
    }
    records.append(rec)

# Write as JavaScript variable
with open('data.js', 'w', encoding='utf-8') as f:
    f.write('const KNMP_DATA = ')
    json.dump(records, f, ensure_ascii=False, indent=None)
    f.write(';\n')

print(f"Converted {len(records)} records to data.js")

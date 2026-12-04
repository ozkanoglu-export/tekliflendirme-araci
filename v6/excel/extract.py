import openpyxl,re,json,sys,warnings
warnings.filterwarnings('ignore')
import pathlib
U=str(pathlib.Path(__file__).resolve().parent/'kaynak')+'/'
FILES={'770':U+'ADO_770_THERMO_SLIDE_KESIM.xlsx','HBSB':U+'ADO_HBSB_DORT_FARKLI_TIP_MALZEME_LISTESI.xlsx',
 'HST':U+'HST_SYNEGO-Classic_Konfektionsliste_2023_11_13.xlsx','SLIDE':U+'SYNEGO_SLIDE_EN_Material-Calculation_11-04-22.xlsx',
 'INOVA':U+'INOVA_KESIM_OLCUSU_REHAU_KODLU_REV_0_200729.xlsx'}
SHEETS={'770':['Şema A Normal O.K','Şema A D.A.K.O.Kayıt',' Şema A Üst Sabitli','Şema B Orta Hareketli','Şema B Tek Hreketli 2 Sabit','Şema C Çift Kanat','Şema C O.Çift Kanat D.A.K.O.K','Şema C Yanlar Çift Kanat','Şema C Yanlar Ç.K. - D.A.O.K'],
 'HBSB':['Şema A1-A2 Tek Kanat Hareketli','Şema B1-B2 Çift Kanat Hareketli','Şema C1(2 Sabit 1 hareketli )','Şema D1 ( 2 Sabit 2 Hareket '],
 'HST':['SI - A ','SI - C','SI - GA','SI - K','SI - K 3-teilig','SI - A 3-teilig','SI - D','SI - F'],
 'SLIDE':['ROTO - A','ROTO - A mit KC'],'INOVA':['2 BÖLMELİ','3 BÖLMELİ']}
REF=re.compile(r"(?:'((?:[^']|'')+)'|([A-Za-z0-9_ÇĞİÖŞÜçğıöşü\.]+))?(!)?\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?")
from openpyxl.utils import column_index_from_string as ci, get_column_letter as cl
def refs(f,cur):
    out=[]
    # strip strings
    f2=re.sub(r'"[^"]*"','""',f)
    for m in re.finditer(r"(?:'((?:[^']|'')+)'!|([A-Za-z_ÇĞİÖŞÜçğıöşü][A-Za-z0-9_ÇĞİÖŞÜçğıöşü\.]*)!)?\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?(?![\w(])",f2):
        sh=(m.group(1) or m.group(2) or cur).replace("''","'")
        c1,r1=ci(m.group(3)),int(m.group(4))
        if m.group(5): c2,r2=ci(m.group(5)),int(m.group(6))
        else: c2,r2=c1,r1
        for r in range(min(r1,r2),max(r1,r2)+1):
            for c in range(min(c1,c2),max(c1,c2)+1): out.append((sh,f'{cl(c)}{r}'))
    return out
def build(key):
    wb=openpyxl.load_workbook(FILES[key])
    cells={}; todo=[]
    for s in SHEETS[key]:
        ws=wb[s]
        for row in ws.iter_rows():
            for x in row:
                if x.value is not None: todo.append((s,x.coordinate))
    seen=set()
    while todo:
        k=todo.pop()
        if k in seen: continue
        seen.add(k); s,a=k
        if s not in wb.sheetnames: print('YOK',k); continue
        v=wb[s][a].value
        if v is None: continue
        if hasattr(v,'isoformat'): v=str(v)
        cells[f'{s}!{a}']=v
        if isinstance(v,str) and v.startswith('='): todo+=refs(v[1:],s)
    return cells
if __name__=='__main__':
    allm={}
    for k in SHEETS:
        c=build(k); allm[k]=c
        print(k,len(c),len(json.dumps(c,ensure_ascii=False)))
    json.dump(allm,open('model_raw.json','w'),ensure_ascii=False)

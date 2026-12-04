import openpyxl,re,json,warnings
warnings.filterwarnings('ignore')
from extract import FILES,SHEETS,refs
from openpyxl.utils import column_index_from_string as ci
HDR={'770':(13,{'code':'D','kg':'E','desc':'G','pos':'H','qty':'K','len':'L','unit':'M','angL':'N','angR':'O','boy':'V','paket':'W'}),
     'HBSB':(14,{'code':'D','desc':'E','pos':'J','qty':'M','len':'N','unit':'O','angL':'P','angR':'Q','paket':'T','kg':'Y'}),
     'HST':(5,{'code':'N','desc':'O','pos':'R','dir':'S','qty':'T','ang':'U','len':'V'}),
     'SLIDE':(9,{'code':'N','desc':'O','pos':'Q','dir':'S','qty':'T','ang':'U','len':'V','formula':'R'}),
     'INOVA':(1,{'code':'G','desc':'H','qty':'I','len':'J'})}
def shift(cols,n):
    from openpyxl.utils import get_column_letter as gl
    return {k:gl(ci(v)+n) for k,v in cols.items()}
def layout(key,ws):
    hr,cols=HDR[key]
    # DAKOK sayfaları bir sütun kaymış: başlık satırında 'Kodu' nerede?
    if key=='770':
        for c in range(1,10):
            if str(ws.cell(hr,c).value or '').strip()=='Kodu': cols=shift(cols,c-4); break
    end=ws.max_row
    for r in range(hr+1,ws.max_row+1):
        v=ws.cell(r,ci(cols['code'])).value
        if isinstance(v,str) and v.startswith('Önemli Not'): end=r-1; break
    return {'hdr':hr,'cols':cols,'end':end}
def build(key, patch=None):
    wb=openpyxl.load_workbook(FILES[key])
    if patch:
        for (s,a),v in patch.items(): wb[s][a].value=v
    lay={}; todo=[]
    for s in SHEETS[key]:
        ws=wb[s]; L=layout(key,ws); lay[s]=L
        want=set(L['cols'].values())
        for row in ws.iter_rows(min_row=1,max_row=L['end']):
            for x in row:
                if x.value is None: continue
                if x.row<=L['hdr'] or x.column_letter in want: todo.append((s,x.coordinate))
    cells={}; seen=set()
    while todo:
        k=todo.pop()
        if k in seen: continue
        seen.add(k); s,a=k
        if s not in wb.sheetnames: continue
        v=wb[s][a].value
        if v is None: continue
        if hasattr(v,'isoformat'): v=str(v)
        if isinstance(v,float) and v.is_integer(): v=int(v)
        if isinstance(v,str) and v.startswith('='):
            v=v.replace('[1]AUSWAHL!','AUSWAHL!')
            # SYNEGO SLIDE 'mit KC' sayfası kopyalanırken kaynak payı başvurusu kopmuş (#REF!) → AUSWAHL!$J$33 (kaynak payı)
            if key=='SLIDE' and s=='ROTO - A mit KC': v=v.replace('#REF!','AUSWAHL!$J$33')
        cells[f'{s}!{a}']=v
        if isinstance(v,str) and v.startswith('='): todo+=refs(v[1:].replace('[1]',''),s)
    return {'cells':cells,'layout':lay}
PATCH={'770':{('Şema A Normal O.K','L27'):'=I4-125'}}
if __name__=='__main__':
    out={}
    for k in SHEETS:
        out[k]=build(k,PATCH.get(k)); print(k,len(out[k]['cells']),len(json.dumps(out[k],ensure_ascii=False)))
    json.dump(out,open('model.json','w'),ensure_ascii=False,separators=(',',':'))

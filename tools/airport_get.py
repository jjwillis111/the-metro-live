# pip install pyarrow shapely; then: python3 tools/airport_get.py && python3 tools/airport.py
import os,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,pyarrow.parquet as pq
kw=dict(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
s3=fs.S3FileSystem(tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt'),**kw)
f=(pc.field('bbox','xmin')<-77.025)&(pc.field('bbox','xmax')>-77.065)&(pc.field('bbox','ymin')<38.875)&(pc.field('bbox','ymax')>38.83)
for theme,typ,cols in [('base','infrastructure',['geometry','names','subtype','class','source_tags']),('buildings','building',['geometry','names','class','subtype','height']),]:
    d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/',filesystem=s3,format='parquet')
    cols=[c for c in cols if c in d.schema.names]
    t=d.to_table(columns=cols,filter=f);os.makedirs('/tmp/air',exist_ok=True);pq.write_table(t,'/tmp/air/'+typ+'.parquet');print(typ,t.num_rows,flush=True)

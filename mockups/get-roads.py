import os,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,pyarrow.parquet as pq
kw=dict(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
ca=os.path.expanduser('~/.ccr/ca-bundle.crt')
try: s3=fs.S3FileSystem(tls_ca_file_path=ca,**kw)
except TypeError: s3=fs.S3FileSystem(**kw)
d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/',filesystem=s3,format='parquet')
f=(pc.field('bbox','xmin')<-76.72)&(pc.field('bbox','xmax')>-77.55)&(pc.field('bbox','ymin')<39.15)&(pc.field('bbox','ymax')>38.70)&(pc.field('subtype')=='road')&pc.field('class').isin(['motorway','trunk','primary','secondary','tertiary'])
t=d.to_table(columns=['geometry','names','class','road_flags'],filter=f)
pq.write_table(t,'/tmp/ov/roads.parquet');print(t.num_rows)

from labkit.android_java import compile_views

def apply(stage, ctx):
    compile_views(ctx, target="smali_classes7", required=("com/ymusic/lab/Mornye.smali",))

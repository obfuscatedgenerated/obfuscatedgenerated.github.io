.section .rdata, "dr"
.global os_bundle
.global os_bundle_end

os_bundle:
    .incbin "ollieos.js"
os_bundle_end:
    .byte 0
ENTRY(_start)
MEMORY {
  CODE (rx) : ORIGIN = 0x80000000, LENGTH = 16K   /* then the screen, 12K, at 0x80004000 */
  DATA (rw) : ORIGIN = 0x80007000, LENGTH = 1K    /* then the stack, down from 0x80008000 */
}
SECTIONS {
  .text : { KEEP(*(.text.start)) *(.text .text.*) *(.rodata .rodata.* .srodata .srodata.*) } > CODE
  .data : { *(.data .data.* .sdata .sdata.*) } > DATA
  .bss (NOLOAD) : { *(.bss .bss.* .sbss .sbss.*) } > DATA
  /DISCARD/ : { *(.eh_frame .eh_frame.*) }
}

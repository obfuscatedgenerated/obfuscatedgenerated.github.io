/**
 * @group Program Types
 * @groupDescription Type interfaces for the definition of program files.
 *
 * @category Programs
 */
export {
    type Program,
    type ProgramMain,
    type ProgramMainData,
    type ArgDescriptions,
    type ProgramGUIProps
} from "@ollieos/kernel/types";

/**
 * @group Program Types
 * @category Completions
 */
export {
    type CompletionGenerator,
    type CompletionData,
    type CompletionRequest,
} from "@ollieos/kernel/types";

/**
 * @group Program Types
 * @category Kernel Functions
 */
export {
    type KernelFunc,
    type KernelFuncs,
    type KernelFuncData,
    type RequestKernelFunc,
} from "@ollieos/kernel/types";

/**
 * @group Program Types
 * @category Threads
 */
export {
    type ThreadFunc,
    type ThreadFuncs,
    type ThreadData,
    type RunThread,
} from "@ollieos/kernel/types";

/**
 * @group Program Types
 * @category Programs
 */
export {
    type ProgramSections,
    type UserspaceProgramMainData,
} from "@ollieos/kernel/types";

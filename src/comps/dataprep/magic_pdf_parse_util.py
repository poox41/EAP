# Copyright (c) Opendatalab. All rights reserved.
import os
import json
from magic_pdf.data.data_reader_writer import FileBasedDataWriter, FileBasedDataReader
from magic_pdf.data.dataset import PymuDocDataset
from magic_pdf.model.doc_analyze_by_custom_model import doc_analyze
from magic_pdf.config.enums import SupportedPdfParseMethod
from loguru import logger
# # args
# pdf_file_name = "/tmp/CAGRA.pdf"  # replace with the real pdf path
# name_without_suff = pdf_file_name.split(".")[0]

# # prepare env
# local_image_dir, local_md_dir = "output/images", "output"
# image_dir = str(os.path.basename(local_image_dir))

# os.makedirs(local_image_dir, exist_ok=True)

# image_writer, md_writer = FileBasedDataWriter(local_image_dir), FileBasedDataWriter(
#     local_md_dir
# )

# # read bytes
# reader1 = FileBasedDataReader("")
# pdf_bytes = reader1.read(pdf_file_name)  # read the pdf content

# # proc
# ## Create Dataset Instance
# ds = PymuDocDataset(pdf_bytes)

# ## inference
# if ds.classify() == SupportedPdfParseMethod.OCR:
#     infer_result = ds.apply(doc_analyze, ocr=True)

#     ## pipeline
#     pipe_result = infer_result.pipe_ocr_mode(image_writer)

# else:
#     infer_result = ds.apply(doc_analyze, ocr=False)

#     ## pipeline
#     pipe_result = infer_result.pipe_txt_mode(image_writer)



# ### draw model result on each page
# infer_result.draw_model(os.path.join(local_md_dir, f"{name_without_suff}_model.pdf"))

# ### get model inference result
# model_inference_result = infer_result.get_infer_res()

# ### draw layout result on each page
# pipe_result.draw_layout(os.path.join(local_md_dir, f"{name_without_suff}_layout.pdf"))

# ### draw spans result on each page
# pipe_result.draw_span(os.path.join(local_md_dir, f"{name_without_suff}_spans.pdf"))

# ### get markdown content
# md_content = pipe_result.get_markdown(image_dir)

# ### dump markdown
# pipe_result.dump_md(md_writer, f"{name_without_suff}.md", image_dir)

# ### get content list content
# content_list_content = pipe_result.get_content_list(image_dir)

# ### dump content list
# pipe_result.dump_content_list(md_writer, f"{name_without_suff}_content_list.json", image_dir)

# ### get middle json
# middle_json_content = pipe_result.get_middle_json()

# ### dump middle json
# pipe_result.dump_middle_json(md_writer, f'{name_without_suff}_middle.json')





def pdf_parse_main(
        pdf_path: str,
        parse_method: str = 'auto',
        output_dir: str = None,
):
    pdf_name = os.path.basename(pdf_path).split('.')[0]
    pdf_path_parent = os.path.dirname(pdf_path)
    if output_dir:
        output_path = os.path.join(output_dir, pdf_path)
    else:
        output_path = os.path.join(pdf_path_parent, pdf_name)

    output_image_path = os.path.join(output_path, 'images')
    # get the image_writer and md_writer
    image_writer, md_writer = FileBasedDataWriter(output_image_path), FileBasedDataWriter(output_path)
    image_dir = str(os.path.basename(output_image_path))

    # read bytes
    reader1 = FileBasedDataReader("")
    pdf_bytes = reader1.read(pdf_path)  # read the pdf content

    # proc
    ## Create Dataset Instance
    ds = PymuDocDataset(pdf_bytes)

    ## inference
    if parse_method == 'auto':
        if ds.classify() == SupportedPdfParseMethod.OCR:
            logger.info("Using OCR mode")
            infer_result = ds.apply(doc_analyze, ocr=True)
            pipe_result = infer_result.pipe_ocr_mode(image_writer)
        else:
            logger.info("Using TXT mode")
            infer_result = ds.apply(doc_analyze, ocr=False)
            pipe_result = infer_result.pipe_txt_mode(image_writer)
    elif parse_method == 'ocr':
        logger.info("Using OCR mode")
        infer_result = ds.apply(doc_analyze, ocr=True)
        pipe_result = infer_result.pipe_ocr_mode(image_writer)
    elif parse_method == 'txt':
        logger.info("Using TXT mode")
        infer_result = ds.apply(doc_analyze, ocr=False)
        pipe_result = infer_result.pipe_txt_mode(image_writer)
    else:
        raise ValueError(f"Unsupported parse method: {parse_method}")
    
    ### get middle json
    middle_json_content = pipe_result.get_middle_json()
    ### get markdown content
    md_content = pipe_result.get_markdown(image_dir)
    return middle_json_content,md_content


def extract_page_info(data):
    # Add error handling for None input
    if data is None:
        logger.error("Input data is None")
        return []

    result = []

    # Get pdf_info with default empty list if not found
    json_data = json.loads(data)
    pdf_info = json_data["pdf_info"]
    if not pdf_info:
        logger.warning("No pdf_info found in input data")
        return []

    for page_idx, page in enumerate(pdf_info):
        zones = []
        blocks = []
        # Extracting para_blocks
        para_blocks = page.get("para_blocks", [])
        if para_blocks:
            for block in para_blocks:
                blocks_out = block.get("blocks", [])
                if blocks_out:
                    blocks.extend(blocks_out)
                else:
                    blocks.append(block)
        i=0;
        for block in blocks:
            zone = {
                "rect": block.get("bbox", []),
                "type": block.get("type", ""),
                "is_discard": False,
                "lines": [],
                "index": i,
            }            
            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    zone["lines"].append({
                        "text": span.get("content", ""),
                        "rect": span.get("bbox", []),
                        "type": span.get("type", ""),
                        "is_discard": False
                    })
            zones.append(zone)
            i +=1
        # Extracting discarded_blocks
        for block in page.get("discarded_blocks", []):
            zone = {
                "rect": block.get("bbox", []),
                "type": block.get("type", ""),
                "is_discard": True,
                "lines": []
            }

            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    zone["lines"].append({
                        "text": span.get("content", ""),
                        "rect": span.get("bbox", []),
                        "type": span.get("type", ""),
                        "is_discard": True
                    })
            zones.append(zone)

        # # Sort zones by y1 (top-left corner) and then by x1 (left)
        # valid_zones = [zone for zone in zones if 'rect' in zone and len(zone['rect']) >= 2]
        # valid_zones.sort(key=lambda x: (x['rect'][1], x['rect'][0]))
        # # zones.sort(key=lambda x: (x['rect'][1], x['rect'][0]))
        # zones = valid_zones

        # Page info structure
        page_info = {
            "page_info": {
                "page_no": page_idx + 1,
                "page_size": {
                    "width": page["page_size"][0],
                    "height": page["page_size"][1]
                }
            },
            "zones": zones
        }

        result.append(page_info)

    return result

# 测试
if __name__ == '__main__':
    current_script_dir = os.path.dirname(os.path.abspath(__file__))
    # demo_names = ['demo1', 'demo2', 'small_ocr']
    md_content = None
    demo_names = ['/tmp/CAGRA_6','/tmp/中国启蒙运动A-10']
    demo_names = ['/tmp/中国启蒙运动A-10']
    demo_names = ['/tmp/CAGRA_6']
    
    for name in demo_names:
        file_path = os.path.join(current_script_dir, f'{name}.pdf')
        # page_bytes = extract_pdf_pages_as_bytes(file_path,-1,-1)
        # logger.debug(f"length page_bytes: {len(page_bytes)}")
        # pdf_mid_data,md_content = pdf_parse_main(file_path,beginPageNo=0,endPageNo=-1)
        pdf_mid_data,md_content = pdf_parse_main(file_path,parse_method="ocr")
        logger.debug(f"pdf_mid_data: {pdf_mid_data}")   
        logger.debug(f"md_content: {md_content}")
        # pdf_mid_data,md_content = pdf_parse_main(file_path)
        
        # logger.debug(f"pdf_mid_data: {pdf_mid_data}")

        pages_info = extract_page_info(pdf_mid_data)
        pretty_json = json.dumps(pages_info,ensure_ascii=False, indent=4)
        logger.debug(f"pdf_mid_data: {json.dumps(pdf_mid_data,ensure_ascii=False, indent=4)}")
        logger.debug(f"pages_info: {pretty_json}")
        logger.debug(f"md_content: {md_content}")